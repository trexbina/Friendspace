const container = document.getElementById('messages-container');
if (!container) {
  throw new Error('Chat container element missing.');
}

const rawConfig = container.dataset.chatConfig || '{}';
const config = window.ChatConfig || JSON.parse(rawConfig);
const inboxView = document.getElementById('inbox-view');
const chatView = document.getElementById('chat-view');
const conversationList = document.getElementById('conversation-list');
const inboxEmpty = document.getElementById('inbox-empty');
const chatArea = document.getElementById('chat-area');
const chatForm = document.getElementById('chat-form');
const chatInput = document.getElementById('chat-input');
const attachButton = document.getElementById('attach-image-btn');
const attachInput = document.getElementById('attach-image-input');
const backButton = chatView.querySelector('.back-to-inbox');
const chatUserLastSeen = document.getElementById('chat-user-last-seen');
const newChatButton = document.getElementById('new-chat-button');
const newChatModal = document.getElementById('new-chat-modal');
const newChatClose = document.getElementById('new-chat-close');
const newChatList = document.getElementById('new-chat-list');
const newChatSearch = document.getElementById('new-chat-search');
const attachmentPreview = document.getElementById('attachment-preview');
const attachmentPreviewImg = document.getElementById('attachment-preview-img');
const attachmentPreviewRemove = document.getElementById('attachment-preview-remove');

const state = {
  conversations: new Map(),
  selectedConversation: null,
  socket: null,
  socketReady: false,
  reconnectDelay: 1000,
  heartbeatTimer: null,
  pendingMarks: new Set(),
  friendCache: [],
  friendsLoaded: false,
  friendsLoading: false,
  pendingFile: null,
  pendingPreviewUrl: null,
};

const defaultAvatar = '../uploads/profile_photos/default-profile-pic.png';

// Page header title element (main H1) and the page-title span inside it
const headerTitle = document.querySelector('.messages-header h1') || document.querySelector('h1');
const pageTitleEl = document.getElementById('page-title');
const originalTitle = pageTitleEl ? pageTitleEl.textContent : (headerTitle ? headerTitle.textContent : 'Messages');

const fetchOptions = {
  credentials: 'include',
  headers: {
    'Accept': 'application/json',
  },
};

init();

function init() {
  // load initial data
  Promise.all([loadConversations()])
    .catch((error) => console.error('Failed to load conversations', error))
    .finally(() => {
      toggleEmptyState();
    });

  registerListeners();
  openSocket();
}

function registerListeners() {
  conversationList.addEventListener('click', (event) => {
    const item = event.target.closest('.messages-item');
    if (!item) return;
    const userId = Number.parseInt(item.dataset.userId, 10);
    if (!Number.isFinite(userId)) return;
    activateConversation(userId);
  });

  backButton.addEventListener('click', () => { //when you press on the back button
    chatView.classList.add('hidden');
    inboxView.classList.remove('hidden');
    state.selectedConversation = null;
    chatArea.innerHTML = '';
    if (chatUserLastSeen) chatUserLastSeen.textContent = '';
    clearAttachmentPreview();
  });

  // restore page header when returning to inbox
  backButton.addEventListener('click', () => {
    const titleEl = document.getElementById('page-title') || document.querySelector('.messages-header h1') || document.querySelector('h1');
    if (titleEl) titleEl.textContent = originalTitle;
  });

  if (!config.endpoints?.friends && newChatButton) {
    newChatButton.hidden = true;
  }

  if (config.endpoints?.friends && newChatButton) {
    newChatButton.addEventListener('click', () => {
      openNewChatModal().catch((error) => {
        console.error('Failed to open friend picker', error);
        if (newChatList) {
          newChatList.innerHTML = '<div class="new-chat-empty">Unable to load friends right now. Please try again.</div>';
        }
        if (newChatModal) {
          newChatModal.classList.remove('hidden');
        }
      });
    });
  }

  if (newChatClose) {
    newChatClose.addEventListener('click', () => closeNewChatModal());
  }

  if (newChatModal) {
    newChatModal.addEventListener('click', (event) => {
      if (event.target === newChatModal) {
        closeNewChatModal();
      }
    });
  }

  if (newChatSearch) {
    newChatSearch.addEventListener('input', () => {
      renderFriendPicker(newChatSearch.value || '');
    });
  }

  chatForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!state.selectedConversation) return;

    const messageText = chatInput.value.trim();
    const file = state.pendingFile;

    if (!messageText && !file) return;

    let uploadedImage = null;
    if (file) {
      try {
        uploadedImage = await uploadImage(file);
      } catch (error) {
        console.error(error);
        alert(error.message || 'Failed to upload image.');
        return;
      }
    }

    const tempId = `tmp-${Date.now()}-${Math.random().toString(16).slice(2)}`;
    const optimisticMessage = {
      temp_id: tempId,
      message_id: null,
      sender_id: config.userId,
      receiver_id: state.selectedConversation.userId,
      message_text: messageText,
      image_path: uploadedImage ? uploadedImage.previewPath : null,
      created_at: new Date().toISOString(),
      is_read: 1,
    };

    appendMessage(optimisticMessage, { optimistic: true });
    const socketPayload = {
      type: 'sendMessage',
      receiver_id: state.selectedConversation.userId,
      message_text: messageText,
      image_path: uploadedImage ? uploadedImage.serverPath : null,
      temp_id: tempId,
    };

    const sentViaSocket = sendSocketPayload(socketPayload);
    if (!sentViaSocket) {
      await sendMessageViaHttp(
        tempId,
        state.selectedConversation.userId,
        messageText,
        uploadedImage ? uploadedImage.serverPath : null
      );
    }

    chatInput.value = '';
    chatInput.style.height = 'auto';
    clearAttachmentPreview();
  });

  chatInput.addEventListener('input', autoResizeTextarea);

  chatInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      if (typeof chatForm.requestSubmit === 'function') {
        chatForm.requestSubmit();
      } else {
        chatForm.dispatchEvent(new Event('submit', { cancelable: true }));
      }
    }
  });

  attachButton.addEventListener('click', (event) => {
    event.preventDefault();
    attachInput.click();
  });

  attachInput.addEventListener('change', (event) => {
    const file = event.target.files[0];
    if (!file) {
      if (!state.pendingFile) {
        clearAttachmentPreview();
      } else if (attachInput) {
        attachInput.value = '';
      }
      return;
    }
    handleAttachmentSelection(file);
  });

  if (attachmentPreviewRemove) {
    attachmentPreviewRemove.addEventListener('click', () => {
      clearAttachmentPreview();
    });
  }
}

async function loadConversations() {
  const response = await fetch(config.endpoints.conversations, fetchOptions);
  if (!response.ok) {
    throw new Error('Failed to fetch conversations.');
  }
  const data = await response.json();
  if (!data.success) {
    throw new Error(data.error || 'Failed to load conversations.');
  }

  state.conversations.clear();
  for (const convo of data.conversations) {
    state.conversations.set(convo.user_id, normalizeConversation(convo));
  }
  renderConversationList();
}

async function ensureFriendsLoaded() {
  if (!config.endpoints?.friends) {
    throw new Error('Friends endpoint not configured.');
  }

  if (state.friendsLoaded) {
    return state.friendCache;
  }

  if (state.friendsLoading) {
    return new Promise((resolve, reject) => {
      const poll = () => {
        if (!state.friendsLoading) {
          return state.friendsLoaded ? resolve(state.friendCache) : reject(new Error('Unable to load friends.'));
        }
        setTimeout(poll, 120);
      };
      poll();
    });
  }

  state.friendsLoading = true;
  try {
    const response = await fetch(config.endpoints.friends, fetchOptions);
    if (!response.ok) {
      throw new Error('Failed to fetch friends.');
    }
    const data = await response.json();
    if (!data.success) {
      throw new Error(data.error || 'Failed to load friends.');
    }
    state.friendCache = (data.friends || []).map((friend) => ({
      userId: Number.parseInt(friend.user_id, 10),
      fullName: friend.full_name || 'Friendster User',
      profilePic: friend.profile_pic || defaultAvatar,
      lastSeen: friend.last_seen || null,
    }));
    state.friendsLoaded = true;
    return state.friendCache;
  } finally {
    state.friendsLoading = false;
  }
}

async function sendMessageViaHttp(tempId, receiverId, messageText, imagePath) {
  if (!config.endpoints?.sendMessage) {
    markMessageFailed(tempId, 'Message service is unavailable.');
    return;
  }

  const payload = {
    receiver_id: receiverId,
    message_text: messageText,
    image_path: imagePath || '',
  };

  try {
    const response = await fetch(config.endpoints.sendMessage, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Accept': 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      throw new Error('Failed to send message.');
    }

    const data = await response.json();
    if (!data.success) {
      throw new Error(data.error || 'Failed to send message.');
    }

    if (data.message) {
      onIncomingMessage(data.message, tempId);
    }
  } catch (error) {
    console.error('Backup message send failed', error);
    markMessageFailed(tempId, error.message || 'Failed to send message.');
  }
}

async function openNewChatModal() {
  if (!newChatModal) return;

  if (newChatSearch) {
    newChatSearch.value = '';
  }

  try {
    await ensureFriendsLoaded();
    renderFriendPicker('');
  } catch (error) {
    if (newChatList) {
      newChatList.innerHTML = '<div class="new-chat-empty">Unable to load friends right now. Please try again.</div>';
    }
    throw error;
  }

  newChatModal.classList.remove('hidden');
  if (newChatSearch) {
    newChatSearch.focus();
  }
}

function closeNewChatModal() {
  if (!newChatModal) return;
  newChatModal.classList.add('hidden');
  if (newChatSearch) {
    newChatSearch.value = '';
  }
}

function renderFriendPicker(query = '') {
  if (!newChatList) return;

  const normalized = query.trim().toLowerCase();
  const friends = (state.friendCache || []).filter((friend) => {
    if (!normalized) return true;
    return friend.fullName.toLowerCase().includes(normalized);
  });

  newChatList.innerHTML = '';

  if (friends.length === 0) {
    newChatList.innerHTML = normalized
      ? '<div class="new-chat-empty">No friends match your search.</div>'
      : '<div class="new-chat-empty">No friends available yet.</div>';
    return;
  }

  const fragment = document.createDocumentFragment();

  friends.forEach((friend) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'new-chat-item';
    button.dataset.userId = String(friend.userId);
    button.setAttribute('role', 'option');
    button.addEventListener('click', () => startChatWithFriend(friend));

    const avatar = document.createElement('img');
    avatar.src = friend.profilePic || defaultAvatar;
    avatar.alt = friend.fullName;

    const text = document.createElement('div');
    text.className = 'new-chat-text';

    const name = document.createElement('div');
    name.className = 'new-chat-name';
    name.textContent = friend.fullName;

    const meta = document.createElement('div');
    meta.className = 'new-chat-meta';
    meta.textContent = friend.lastSeen ? `Last seen ${formatRelativeTime(friend.lastSeen)}` : 'Available to chat';

    text.appendChild(name);
    text.appendChild(meta);

    button.appendChild(avatar);
    button.appendChild(text);

    fragment.appendChild(button);
  });

  newChatList.appendChild(fragment);
}

function startChatWithFriend(friend) {
  if (!friend || !Number.isFinite(friend.userId)) {
    return;
  }

  let conversation = state.conversations.get(friend.userId);
  if (!conversation) {
    conversation = {
      userId: friend.userId,
      fullName: friend.fullName,
      profilePic: friend.profilePic || defaultAvatar,
      lastMessageText: '',
      lastMessageImage: null,
      lastMessageTime: null,
      lastSenderId: friend.userId,
      unreadCount: 0,
      lastSeen: friend.lastSeen || null,
    };
    state.conversations.set(friend.userId, conversation);
    renderConversationList();
  } else {
    conversation.fullName = friend.fullName;
    conversation.profilePic = friend.profilePic || conversation.profilePic || defaultAvatar;
    conversation.lastSeen = friend.lastSeen || conversation.lastSeen || null;
  }

  closeNewChatModal();
  activateConversation(friend.userId);
}

function normalizeConversation(convo) {
  const profile = convo.profile_pic && convo.profile_pic !== '' ? convo.profile_pic : defaultAvatar;
  return {
    userId: Number.parseInt(convo.user_id, 10),
    fullName: convo.full_name || 'Friendster User',
    profilePic: profile,
    lastMessageText: convo.last_message_text || '',
    lastMessageImage: convo.last_message_image || null,
    lastMessageTime: convo.last_message_time || null,
    lastSenderId: Number.parseInt(convo.last_sender_id || convo.user_id, 10),
    unreadCount: Number.parseInt(convo.unread_count || 0, 10),
    lastSeen: convo.last_seen || null,
  };
}

function renderConversationList() {
  conversationList.innerHTML = '';
  const items = Array.from(state.conversations.values())
    .filter(Boolean)
    .sort((a, b) => {
      const dateA = a.lastMessageTime ? Date.parse(a.lastMessageTime) : 0;
      const dateB = b.lastMessageTime ? Date.parse(b.lastMessageTime) : 0;
      return dateB - dateA;
    });

  if (items.length === 0) {
    inboxEmpty.hidden = false;
    return;
  }
  inboxEmpty.hidden = true;

  for (const convo of items) {
    const li = document.createElement('li');
    li.className = 'messages-item';
    li.dataset.userId = String(convo.userId);
    if (state.selectedConversation && state.selectedConversation.userId === convo.userId) {
      li.classList.add('active');
    }

    const avatar = document.createElement('div');
    avatar.className = 'user-icon';
    const avatarImg = document.createElement('img');
    avatarImg.src = convo.profilePic || defaultAvatar;
    avatarImg.alt = convo.fullName;
    avatar.appendChild(avatarImg);

    const body = document.createElement('div');
    body.className = 'conversation-body';

    const header = document.createElement('div');
    header.className = 'conversation-header';

    const name = document.createElement('div');
    name.className = 'user-name';
    name.textContent = convo.fullName;

    // left container for name + unread badge
    const left = document.createElement('div');
    left.className = 'conversation-left';
    left.appendChild(name);

    // right-side meta container (timestamp)
    const meta = document.createElement('div');
    meta.className = 'conversation-meta';

    const time = document.createElement('span');
    time.className = 'timestamp';
    time.textContent = convo.lastMessageTime ? formatRelativeTime(convo.lastMessageTime) : '';

    meta.appendChild(time);

    header.appendChild(left);
    header.appendChild(meta);

    const preview = document.createElement('div');
    preview.className = 'conversation-preview';
    preview.textContent = buildPreview(convo);

    body.appendChild(header);
    body.appendChild(preview);

    li.appendChild(avatar);
    li.appendChild(body);

    if (config.endpoints?.deleteConversation) {
      const deleteButton = document.createElement('button');
      deleteButton.type = 'button';
      deleteButton.className = 'delete-conversation-btn';
      deleteButton.textContent = 'Delete';
      deleteButton.addEventListener('click', (event) => {
        event.preventDefault();
        event.stopPropagation();
        promptDeleteConversation(convo.userId, convo.fullName);
      });
      li.appendChild(deleteButton);
    }

    if (convo.unreadCount > 0) {
      const badge = document.createElement('span');
      badge.className = 'unread-badge';
      badge.textContent = String(convo.unreadCount);
      // put the badge beside the user name on the left
      const leftEl = header.querySelector('.conversation-left');
      if (leftEl) {
        leftEl.appendChild(badge);
      } else {
        li.insertBefore(badge, body);
      }
    }

    conversationList.appendChild(li);
  }
}

function activateConversation(userId) {
  const convo = state.conversations.get(userId);
  if (!convo) return;

  state.selectedConversation = convo;
  inboxView.classList.add('hidden');
  chatView.classList.remove('hidden');
  // update page-title span to reflect opened conversation
  const titleEl = document.getElementById('page-title') || document.querySelector('.messages-header h1') || document.querySelector('h1');
  if (titleEl) titleEl.textContent = convo.fullName;
  if (chatUserLastSeen) chatUserLastSeen.textContent = convo.lastSeen ? `Last seen ${formatRelativeTime(convo.lastSeen)}` : '';
  chatArea.innerHTML = '';
  clearAttachmentPreview();

  Array.from(conversationList.children).forEach((item) => {
    item.classList.toggle('active', Number(item.dataset.userId) === userId);
  });

  loadMessages(userId)
    .then(() => {
      scrollChatToBottom();
      if (convo.unreadCount > 0) {
        requestMarkAsRead(userId);
        convo.unreadCount = 0;
        renderConversationList();
      }
    })
    .catch((error) => console.error('Failed to load messages', error));
}

function closeActiveConversation() {
  state.selectedConversation = null;
  chatArea.innerHTML = '';
  if (chatUserLastSeen) chatUserLastSeen.textContent = '';
  chatView.classList.add('hidden');
  inboxView.classList.remove('hidden');
  clearAttachmentPreview();
  Array.from(conversationList.children).forEach((item) => item.classList.remove('active'));
  const titleEl = document.getElementById('page-title') || document.querySelector('.messages-header h1') || document.querySelector('h1');
  if (titleEl) titleEl.textContent = originalTitle;
}

function promptDeleteConversation(userId, fullName) {
  if (!Number.isFinite(userId)) return;
  const name = fullName && fullName.trim() !== '' ? fullName : 'this friend';
  const confirmed = window.confirm(`Delete conversation with ${name}? This will remove all messages for both of you on your account.`);
  if (!confirmed) {
    return;
  }
  deleteConversation(userId);
}

async function deleteConversation(userId) {
  if (!config.endpoints?.deleteConversation) {
    alert('Conversation delete service is unavailable.');
    return;
  }

  try {
    const response = await fetch(config.endpoints.deleteConversation, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Accept': 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ withUser: userId }),
    });

    if (!response.ok) {
      throw new Error('Failed to delete conversation.');
    }

    const data = await response.json();
    if (!data.success) {
      throw new Error(data.error || 'Failed to delete conversation.');
    }

    state.conversations.delete(userId);
    if (state.selectedConversation && state.selectedConversation.userId === userId) {
      closeActiveConversation();
    }

    renderConversationList();
  } catch (error) {
    console.error('Delete conversation failed', error);
    alert(error.message || 'Failed to delete conversation.');
  }
}

async function loadMessages(otherUserId) {
  const url = new URL(config.endpoints.messages, window.location.href);
  url.searchParams.set('with', otherUserId);

  const response = await fetch(url.toString(), fetchOptions);
  if (!response.ok) {
    throw new Error('Failed to fetch messages.');
  }
  const data = await response.json();
  if (!data.success) {
    throw new Error(data.error || 'Failed to load messages.');
  }

  chatArea.innerHTML = '';
  data.messages.forEach((msg) => appendMessage(msg, { optimistic: false }));
}

function appendMessage(message, { optimistic }) {
  const isSender = Number(message.sender_id) === Number(config.userId);
  const wrapper = document.createElement('div');
  wrapper.className = 'chat-message ' + (isSender ? 'sent' : 'received');
  let replacedExisting = false;

  if (optimistic) {
    wrapper.dataset.tempId = message.temp_id;
    wrapper.classList.add('pending');
  } else {
    if (message.temp_id) {
      const pending = chatArea.querySelector(`[data-temp-id="${cssEscape(message.temp_id)}"]`);
      if (pending) {
        wrapper.dataset.messageId = String(message.message_id);
        pending.replaceWith(wrapper);
        replacedExisting = true;
      }
    }
    if (!replacedExisting && message.message_id) {
      wrapper.dataset.messageId = String(message.message_id);
    }
  }

  const body = document.createElement('div');
  body.className = 'chat-message-body ' + (isSender ? 'sent-body' : '');

  if (!isSender) {
    const avatar = document.createElement('img');
    avatar.className = 'chat-user-icon';
    avatar.src = getMessageAvatar(message);
    avatar.alt = state.selectedConversation?.fullName || 'Friendster User';
    wrapper.appendChild(avatar);
  }

  const meta = document.createElement('div');
  meta.className = 'chat-meta';

  const name = document.createElement('span');
  name.className = 'chat-name';
  name.textContent = isSender ? 'You' : state.selectedConversation?.fullName || 'Friend';

  const time = document.createElement('span');
  time.className = 'chat-time';
  time.textContent = message.created_at ? formatTime(message.created_at) : formatTime(new Date());

  meta.appendChild(name);
  meta.appendChild(time);

  const text = document.createElement('div');
  text.className = 'chat-text' + (isSender ? ' sent-text' : '');

  if (message.message_text) {
    const paragraph = document.createElement('p');
    paragraph.textContent = message.message_text;
    text.appendChild(paragraph);
  }

  if (message.image_path) {
    const img = document.createElement('img');
    img.src = message.image_path;
    img.alt = 'Shared image';
    img.className = 'chat-image';
    text.appendChild(img);
  }

  body.appendChild(meta);
  body.appendChild(text);

  wrapper.appendChild(body);
  if (!replacedExisting) {
    chatArea.appendChild(wrapper);
  }
  scrollChatToBottom();
}

function scrollChatToBottom() {
  chatArea.scrollTop = chatArea.scrollHeight;
}

function buildPreview(convo) {
  if (convo.lastMessageImage) {
    if (Number(convo.lastSenderId) === Number(config.userId)) {
      return 'You sent a photo';
    }
    return 'Sent a photo';
  }
  if (!convo.lastMessageText) return '';
  const text = convo.lastMessageText.trim();
  if (text.length > 80) {
    return text.slice(0, 77) + '…';
  }
  return text;
}

function toggleEmptyState() {
  if (state.conversations.size === 0) {
    inboxEmpty.hidden = false;
  } else {
    inboxEmpty.hidden = true;
  }
}

async function uploadImage(file) {
  const formData = new FormData();
  formData.append('image', file);

  const response = await fetch(config.endpoints.upload, {
    method: 'POST',
    body: formData,
    credentials: 'include',
  });

  if (!response.ok) {
    throw new Error('Upload failed.');
  }
  const data = await response.json();
  if (!data.success) {
    throw new Error(data.error || 'Upload failed.');
  }
  const serverPath = data.path;
  const previewPath = data.preview || (config.assetBase ? `${config.assetBase}${serverPath}` : serverPath);
  return {
    serverPath,
    previewPath,
  };
}

function openSocket() {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const host = window.location.hostname;
  const port = config.wsPort;
  const token = encodeURIComponent(config.wsToken);
  const url = `${protocol}//${host}:${port}/?token=${token}`;

  const socket = new WebSocket(url);
  state.socket = socket;

  socket.addEventListener('open', () => {
    state.socketReady = true;
    state.reconnectDelay = 1000;
    startHeartbeat();
  });

  socket.addEventListener('message', (event) => {
    try {
      const payload = JSON.parse(event.data);
      handleSocketPayload(payload);
    } catch (error) {
      console.error('Invalid socket message', error, event.data);
    }
  });

  socket.addEventListener('close', () => {
    state.socketReady = false;
    stopHeartbeat();
    scheduleReconnect();
  });

  socket.addEventListener('error', (error) => {
    console.error('WebSocket error', error);
    socket.close();
  });
}

function scheduleReconnect() {
  if (state.reconnectDelay > 30000) {
    state.reconnectDelay = 30000;
  }
  setTimeout(() => {
    openSocket();
    state.reconnectDelay = Math.min(state.reconnectDelay * 1.5, 30000);
  }, state.reconnectDelay);
}

function sendSocketPayload(payload) {
  if (state.socket && state.socket.readyState === WebSocket.OPEN) {
    try {
      state.socket.send(JSON.stringify(payload));
      return true;
    } catch (error) {
      console.error('WebSocket send failed', error);
    }
  }

  console.warn('Socket not ready, using fallback transport', payload);
  return false;
}

function handleSocketPayload(payload) {
  switch (payload.type) {
    case 'message':
      onIncomingMessage(payload.message, payload.temp_id);
      break;
    case 'readReceipt':
      onReadReceipt(payload);
      break;
    case 'error':
      console.error('Socket error:', payload.error);
      if (payload.temp_id) {
        markMessageFailed(payload.temp_id, payload.error || 'Message failed to send.');
      }
      break;
    case 'pong':
      break;
    default:
      console.debug('Unhandled socket payload', payload);
  }
}

function onIncomingMessage(message, tempId) {
  if (!message) return;

  const isSender = Number(message.sender_id) === Number(config.userId);
  const otherUserId = isSender ? Number(message.receiver_id) : Number(message.sender_id);
  const otherName = isSender
    ? message.recipient_name || 'Friendster User'
    : message.sender_name || 'Friendster User';
  const otherAvatar = isSender
    ? message.recipient_avatar || defaultAvatar
    : message.sender_avatar || defaultAvatar;

  // Update conversation cache
  let conversation = state.conversations.get(otherUserId);
  if (!conversation) {
    conversation = {
      userId: otherUserId,
      fullName: otherName,
      profilePic: otherAvatar || defaultAvatar,
      lastMessageText: message.message_text || '',
      lastMessageImage: message.image_path || null,
      lastMessageTime: message.created_at,
      lastSenderId: Number(message.sender_id),
      unreadCount: 0,
      lastSeen: null,
    };
    state.conversations.set(otherUserId, conversation);
  } else {
    conversation.fullName = otherName || conversation.fullName;
    conversation.profilePic = otherAvatar || conversation.profilePic;
    conversation.lastMessageText = message.message_text || '';
    conversation.lastMessageImage = message.image_path || null;
    conversation.lastMessageTime = message.created_at;
    conversation.lastSenderId = Number(message.sender_id);
  }

  if (isSender) {
    conversation.unreadCount = 0;
  }

  if (state.selectedConversation && state.selectedConversation.userId === otherUserId) {
  message.temp_id = tempId;
    if (pageTitleEl) pageTitleEl.textContent = conversation.fullName;
    appendMessage(message, { optimistic: false });
    scrollChatToBottom();

    if (Number(message.sender_id) !== Number(config.userId)) {
      requestMarkAsRead(otherUserId);
    }
  } else if (Number(message.sender_id) !== Number(config.userId)) {
    conversation.unreadCount = (conversation.unreadCount || 0) + 1;
  }

  renderConversationList();
}

function requestMarkAsRead(otherUserId) {
  if (state.pendingMarks.has(otherUserId)) return;
  state.pendingMarks.add(otherUserId);
  setTimeout(() => {
    sendSocketPayload({
      type: 'markAsRead',
      withUser: otherUserId,
    });
    state.pendingMarks.delete(otherUserId);
  }, 300);
}

function onReadReceipt(payload) {
  const userId = Number(payload.withUser);
  const convo = state.conversations.get(userId);
  if (convo) {
    convo.unreadCount = 0;
    renderConversationList();
  }

  if (payload.message_ids && Array.isArray(payload.message_ids)) {
    payload.message_ids.forEach((id) => {
      const selector = `[data-message-id="${cssEscape(String(id))}"]`;
      const node = chatArea.querySelector(selector);
      if (node) {
        node.classList.add('read');
      }
    });
  }
}

function startHeartbeat() {
  stopHeartbeat();
  state.heartbeatTimer = setInterval(() => {
    sendSocketPayload({ type: 'ping' });
  }, 25000);
}

function stopHeartbeat() {
  if (state.heartbeatTimer) {
    clearInterval(state.heartbeatTimer);
    state.heartbeatTimer = null;
  }
}

function autoResizeTextarea() {
  chatInput.style.height = 'auto';
  chatInput.style.height = `${Math.min(chatInput.scrollHeight, 160)}px`;
}

function formatTime(input) {
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function formatRelativeTime(input) {
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) return '';
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  const oneDay = 86400000;

  if (diff < oneDay) {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  if (diff < oneDay * 7) {
    return date.toLocaleDateString([], { weekday: 'short', hour: '2-digit', minute: '2-digit' });
  }
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

function getMessageAvatar(message) {
  if (message && typeof message.sender_avatar === 'string' && message.sender_avatar !== '') {
    return message.sender_avatar;
  }

  if (state.selectedConversation && state.selectedConversation.profilePic) {
    return state.selectedConversation.profilePic;
  }

  if (message && typeof message.recipient_avatar === 'string' && message.recipient_avatar !== '') {
    return message.recipient_avatar;
  }

  return defaultAvatar;
}

function handleAttachmentSelection(file) {
  if (!file.type.startsWith('image/')) {
    alert('Please select an image file.');
    if (!state.pendingFile) {
      clearAttachmentPreview();
    } else if (attachInput) {
      attachInput.value = '';
    }
    return;
  }

  const maxSizeBytes = 5 * 1024 * 1024;
  if (file.size > maxSizeBytes) {
    alert('Image is too large. Maximum 5 MB.');
    if (!state.pendingFile) {
      clearAttachmentPreview();
    } else if (attachInput) {
      attachInput.value = '';
    }
    return;
  }

  if (state.pendingPreviewUrl) {
    URL.revokeObjectURL(state.pendingPreviewUrl);
    state.pendingPreviewUrl = null;
  }

  state.pendingFile = file;
  state.pendingPreviewUrl = URL.createObjectURL(file);

  if (attachmentPreviewImg) {
    attachmentPreviewImg.src = state.pendingPreviewUrl;
  }
  if (attachmentPreview) {
    attachmentPreview.classList.remove('hidden');
  }

  if (attachInput) {
    attachInput.value = '';
  }
}

function clearAttachmentPreview() {
  state.pendingFile = null;
  if (state.pendingPreviewUrl) {
    URL.revokeObjectURL(state.pendingPreviewUrl);
    state.pendingPreviewUrl = null;
  }
  if (attachmentPreviewImg) {
    attachmentPreviewImg.src = '';
  }
  if (attachmentPreview) {
    attachmentPreview.classList.add('hidden');
  }
  if (attachInput) {
    attachInput.value = '';
  }
}

function markMessageFailed(tempId, reason) {
  if (!tempId) return;
  const escapedId = cssEscape(String(tempId));
  const node = chatArea.querySelector(`[data-temp-id="${escapedId}"]`);
  if (!node) {
    return;
  }

  if (node.dataset.failed === 'true') {
    return;
  }

  node.dataset.failed = 'true';

  node.classList.remove('pending');
  node.classList.add('failed');

  let status = node.querySelector('.chat-error');
  if (!status) {
    status = document.createElement('div');
    status.className = 'chat-error';
    node.appendChild(status);
  }

  status.textContent = reason || 'Failed to send message.';

  setTimeout(() => {
    alert(reason || 'Failed to send message.');
  }, 0);
}

function cssEscape(value) {
  if (window.CSS && typeof window.CSS.escape === 'function') {
    return window.CSS.escape(value);
  }
  return value.replace(/[^a-zA-Z0-9_-]/g, '_');
}
