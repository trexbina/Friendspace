# Timeline Photos Integration

## Overview
Post images are now automatically saved to your **Timeline Photos** album, making them accessible in the Photos section.

## How It Works

### 1. **Automatic Album Creation**
- When you post an image for the first time, a "Timeline Photos" album is automatically created
- All subsequent post images are saved to this album
- The album is created only once and reused for all timeline posts

### 2. **What Gets Saved**
- **Image**: The uploaded photo file
- **Caption**: First 255 characters of your post content
- **Timestamp**: When the photo was posted

### 3. **User Experience**
- Post images as usual in the dashboard
- Visit **Photos** → Select **Timeline Photos** album
- All your posted photos appear there automatically
- No extra steps required!

## Technical Implementation

### Modified Files

#### `UserCredentials/post_action.php`
- Added `PhotoModel` integration
- After creating a post with an image:
  1. Gets or creates the "Timeline Photos" album
  2. Saves the image path to `album_photos` table
  3. Uses post content as photo caption

#### `JS/dashboard.js`
- Added comment explaining that images are auto-saved to Timeline Photos

#### `dashboard.php`
- Added tooltip to Image upload button for user awareness

## Database Schema

### Tables Used
```sql
-- Albums table stores album metadata
albums (id, user_id, title, description, created_at)

-- Album photos stores individual photos
album_photos (id, album_id, file_path, caption, created_at)
```

## Benefits
✅ All your memories in one place  
✅ Easy photo browsing and management  
✅ Automatic organization  
✅ No duplicate uploads needed  
✅ Seamless integration with existing photo features

## Notes
- Photos remain in both the post wall AND the photo album
- Deleting a post does NOT delete the photo from your album
- You can delete photos individually from the Photos section
- The feature works silently - if album creation fails, the post still succeeds
