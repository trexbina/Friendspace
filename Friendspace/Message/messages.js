// This file now only handles dynamic chat logic and event listeners, relying on the HTML structure from messages.php
document.addEventListener('DOMContentLoaded', () => {
    // Example: Attach event listeners for chat UI elements
    // You can expand this to handle AJAX, message sending, etc.
    const chatForm = document.getElementById('chat-form');
    const chatInput = document.getElementById('chat-input');
    const chatArea = document.getElementById('chat-area');
    const attachBtn = document.getElementById('attach-image-btn');
    const attachInput = document.getElementById('attach-image-input');
    const attachmentPreview = document.getElementById('attachment-preview');
    const attachmentPreviewImg = document.getElementById('attachment-preview-img');
    const attachmentPreviewRemove = document.getElementById('attachment-preview-remove');
    const conversationList = document.getElementById('conversation-list');
    const inboxView = document.getElementById('inbox-view');
    const chatView = document.getElementById('chat-view');
    const headerTitle = document.querySelector('.messages-header h1') || document.querySelector('h1');
    const pageTitleEl = document.getElementById('page-title');
    const originalTitle = pageTitleEl ? pageTitleEl.textContent : (headerTitle ? headerTitle.textContent : 'Messages');

    // Handle image attachment
    if (attachBtn && attachInput) {
        attachBtn.addEventListener('click', (e) => {
            e.preventDefault();
            attachInput.click();
        });
        attachInput.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (!file) return;
            if (!file.type.startsWith('image/')) {
                alert('Please select an image file.');
                return;
            }
            const MAX_BYTES = 5 * 1024 * 1024;
            if (file.size > MAX_BYTES) {
                alert('Image is too large. Maximum 5 MB.');
                attachInput.value = '';
                return;
            }
            const reader = new FileReader();
            reader.onload = (event) => {
                attachmentPreviewImg.src = event.target.result;
                attachmentPreview.classList.remove('hidden');
            };
            reader.readAsDataURL(file);
        });
    }
    if (attachmentPreviewRemove) {
        attachmentPreviewRemove.addEventListener('click', () => {
            attachmentPreview.classList.add('hidden');
            attachmentPreviewImg.src = '';
            if (attachInput) attachInput.value = '';
        });
    }

    // Handle sending messages
    if (chatForm && chatInput && chatArea) {
        chatForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const text = chatInput.value.trim();
            if (!text) return;
            // Here you would send the message via AJAX
            // For now, just append to chat area
            const msg = document.createElement('div');
            msg.className = 'chat-message sent';
            msg.innerHTML = `<div class="chat-message-body sent-body"><div class="chat-meta"><span class="chat-time">${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span></div><div class="chat-text sent-text">${escapeHtml(text)}</div></div>`;
            chatArea.appendChild(msg);
            chatInput.value = '';
            chatArea.scrollTop = chatArea.scrollHeight;
        });
        chatInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                chatForm.dispatchEvent(new Event('submit'));
            }
        });
    }

    // Utility to escape HTML
    function escapeHtml(s) {
        return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }

    // Open a chat view and set the H1 to the conversation name
    function openChatByName(name) {
        if (pageTitleEl && typeof name === 'string') pageTitleEl.textContent = name;
        if (inboxView) inboxView.classList.add('hidden');
        if (chatView) chatView.classList.remove('hidden');
        // name is shown in the page title (`#page-title`) instead of a separate chat-name element
    }

    // Restore inbox view and header
    function backToInbox() {
        if (pageTitleEl) pageTitleEl.textContent = originalTitle;
        if (inboxView) inboxView.classList.remove('hidden');
        if (chatView) chatView.classList.add('hidden');
        // clear any chat-specific UI if needed; page title is restored above
        // clear chat area if desired
        // if (chatArea) chatArea.innerHTML = '';
    }

    // Event delegation: open chat when clicking a conversation item
    if (conversationList) {
        conversationList.addEventListener('click', (e) => {
            // accept different possible item wrappers: .messages-item, li, or role=listitem/option
            const item = e.target.closest('.messages-item, li, [role="option"], [role="listitem"]');
            if (!item || !conversationList.contains(item)) return;
            // Prefer an element with class .user-name inside the item, then other known selectors
            const userNameEl = item.querySelector('.user-name, .new-chat-name, .new-chat-text, h3, h4');
            let name = '';
            if (userNameEl) {
                name = userNameEl.textContent.trim();
            } else if (item.dataset && item.dataset.name) {
                name = item.dataset.name.trim();
            } else if (item.getAttribute('data-name')) {
                name = item.getAttribute('data-name').trim();
            } else {
                // fallback: first line of text content
                const txt = item.textContent || '';
                name = txt.split('\n').map(s => s.trim()).filter(Boolean)[0] || '';
            }
            if (!name) name = 'Conversation';
            openChatByName(name);
        });
    }

    // Back button in chat header
    const backBtn = document.querySelector('.back-to-inbox');
    if (backBtn) {
        backBtn.addEventListener('click', (e) => {
            e.preventDefault();
            backToInbox();
        });
    }
    // You can add more event listeners for inbox, chat switching, etc. as needed
});
