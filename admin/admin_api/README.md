# FriendSpace Admin API

All endpoints now live under `/admin/admin_api` and respond with JSON in the following envelope:

```json
{
  "success": true,
  "message": "optional human-readable text",
  "data": {}
}
```

Errors return `success: false`, a descriptive `message`, and an HTTP status code that matches the failure.

## `overview.php` (GET)

Returns platform-wide metrics.

```json
{
  "success": true,
  "message": "",
  "data": {
    "total_users": 1250,
    "total_posts": 5678,
    "total_reports": 23,
    "active_today": 94,
    "new_users_this_week": 37
  }
}
```

## `users.php`

| Method | Action                                          | Description                                                                  |
| ------ | ----------------------------------------------- | ---------------------------------------------------------------------------- |
| GET    | `action=getUsers`                               | Returns all registered users.                                                |
| POST   | `action=updateUserStatus` + `user_id`, `status` | Updates the moderation status (`active`, `inactive`, `banned`, `suspended`). |
| POST   | `action=deleteUser` + `user_id`                 | Permanently removes a user.                                                  |

Example `getUsers` response:

```json
{
  "success": true,
  "message": "",
  "data": {
    "users": [
      {
        "user_id": 100014,
        "name": "Patrick Bina",
        "email": "trexbina3@gmail.com",
        "status": "active",
        "created_at": "2025-10-23 18:34:40",
        "last_active": "2025-11-15 18:35:48"
      }
    ]
  }
}
```

## `posts.php`

| Method | Action                                            | Description                                        |
| ------ | ------------------------------------------------- | -------------------------------------------------- |
| GET    | `action=getPosts`                                 | Returns recent posts (with like + comment counts). |
| POST   | `action=updatePostContent` + `post_id`, `content` | Updates the text of a post.                        |
| POST   | `action=deletePost` + `post_id`                   | Removes the post.                                  |

Example `getPosts` response:

```json
{
  "success": true,
  "message": "",
  "data": {
    "posts": [
      {
        "post_id": 101,
        "author_id": 100014,
        "author": "Patrick Bina",
        "content": "Sample post content",
        "likes": 8,
        "comments": 3,
        "created_at": "2025-11-15 09:12:09"
      }
    ]
  }
}
```

## `reports.php`

| Method | Action                              | Description                        |
| ------ | ----------------------------------- | ---------------------------------- |
| GET    | `action=getReports`                 | Lists reports awaiting moderation. |
| POST   | `action=reviewReport` + `report_id` | Marks a report as `resolved`.      |
| POST   | `action=rejectReport` + `report_id` | Marks a report as `rejected`.      |

Example `getReports` response:

```json
{
  "success": true,
  "message": "",
  "data": {
    "reports": [
      {
        "report_id": 42,
        "reason": "Inappropriate Content",
        "status": "pending",
        "reported_by": "John Doe",
        "reported_user": "Jane Smith",
        "reported_post_id": 90,
        "created_at": "2025-11-15 10:10:00"
      }
    ]
  }
}
```

## `settings.php`

| Method | Action                                                 | Description                                                    |
| ------ | ------------------------------------------------------ | -------------------------------------------------------------- |
| GET    | `action=getSettings`                                   | Returns toggle values for each admin preference.               |
| POST   | `action=saveSetting` + `setting_name`, `setting_value` | Persists a boolean setting to `admin/admin_api/settings.json`. |

Example `getSettings` response:

```json
{
  "success": true,
  "message": "",
  "data": {
    "settings": {
      "push-notifications": true,
      "email-notifications": true,
      "auto-approve-posts": false,
      "two-factor-auth": true,
      "login-alerts": true
    }
  }
}
```
