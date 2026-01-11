# Spotify to YouTube Playlist Transfer

A Node.js + TypeScript CLI application that transfers your Spotify playlists to YouTube Music playlists.

## Features

- Interactive playlist selection using arrow keys
- Automatic YouTube video search for each track
- Progress logging with colored output
- Error handling and transfer summary
- OAuth authentication for both Spotify and YouTube

## Prerequisites

- Node.js (v16 or higher)
- npm or yarn
- Spotify Developer Account
- Google Cloud Platform Account

## Setup

### 1. Clone the Repository

```bash
git clone <repository-url>
cd spotify-to-yt-music
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Get Spotify API Credentials

1. Go to [Spotify Developer Dashboard](https://developer.spotify.com/dashboard)
2. Log in with your Spotify account
3. Click "Create an App"
4. Fill in the app name and description
5. Once created, you'll see your **Client ID** and **Client Secret**
6. Click "Edit Settings" and add `http://localhost:8888/callback` to Redirect URIs

### 4. Get YouTube API Credentials

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project or select an existing one
3. Enable the **YouTube Data API v3**:
   - Go to "APIs & Services" > "Library"
   - Search for "YouTube Data API v3"
   - Click "Enable"
4. Create OAuth 2.0 credentials:
   - Go to "APIs & Services" > "Credentials"
   - Click "Create Credentials" > "OAuth client ID"
   - Select "Web application"
   - Add `http://localhost:3000/oauth2callback` to Authorized redirect URIs
5. Download or copy your **Client ID** and **Client Secret**

### 5. Get Spotify Refresh Token

To obtain your Spotify refresh token, you need to run the authentication flow once:

1. Temporarily use the `authenticateManual()` method in the code to get your refresh token
2. Visit the Spotify authorization URL when prompted
3. After authorizing, copy the code from the redirect URL
4. The refresh token will be saved and displayed in the console
5. Add this refresh token to your `.env.local` file

Alternatively, you can use the [Spotify Web API Console](https://developer.spotify.com/console/get-current-user-playlists/) to get a refresh token with the required scopes: `playlist-read-private` and `playlist-read-collaborative`.

### 6. Configure Environment Variables

Create a `.env.local` file in the project root:

```env
SPOTIFY_CLIENT_ID="your_spotify_client_id"
SPOTIFY_CLIENT_SECRET="your_spotify_client_secret"
SPOTIFY_REFRESH_TOKEN="your_spotify_refresh_token"

GOOGLE_CLIENT_ID="your_google_client_id"
GOOGLE_CLIENT_SECRET="your_google_client_secret"
```

## Usage

### Start a New Transfer

To begin transferring a Spotify playlist to YouTube:

```bash
npm run new
```

This will:

1. List all your Spotify playlists
2. Let you select one to transfer
3. Prompt for a new YouTube playlist name
4. Create the YouTube playlist
5. Start transferring songs one by one
6. **Save progress automatically** as it goes

### Resume an Interrupted Transfer

If your transfer is interrupted (quota exceeded, network issues, etc.), resume where you left off:

```bash
npm run resume
```

This will:

1. Load your previous transfer state
2. Show progress summary
3. Continue from the last processed track
4. Skip already transferred songs

### Quota Management

YouTube API has daily quota limits (10,000 units by default):

- Each song search: ~100 units
- Each song add: ~50 units
- Typical capacity: ~65-70 songs per day

When quota is exceeded:

- Progress is automatically saved
- Run `npm run resume` the next day to continue
- The app remembers both playlists and your progress

### Legacy Mode (Original Behavior)

For the original single-run mode without state management:

```bash
npm run dev
```

## How It Works

1. **Authentication**: The app authenticates with both Spotify and YouTube APIs
2. **Playlist Selection**: Lists all your Spotify playlists with track counts
3. **Playlist Name**: Prompts you to enter a name for the new YouTube playlist
4. **Playlist Creation**: Creates a new private YouTube playlist
5. **Transfer**: Searches for each track on YouTube and adds it to the playlist
6. **State Persistence**: Saves progress after each song (new/resume modes only)
7. **Summary**: Shows the number of successfully transferred and failed tracks

## Project Structure

```
src/
├── index.ts                 # Main application entry point
├── services/
│   ├── spotify.service.ts   # Spotify API integration
│   └── youtube.service.ts   # YouTube API integration
└── utils/
    └── cli.utils.ts         # CLI utilities (prompts, logging)
```

## Authentication Flow

### Spotify

Uses **Refresh Token Flow** for seamless authentication:

- Requires a one-time setup to obtain a refresh token (see Setup section)
- The app automatically exchanges the refresh token for an access token on each run
- No manual intervention needed after initial setup
- Access tokens are automatically refreshed as needed

### YouTube

Uses **OAuth 2.0 Authorization Code Flow**:

- First run: Displays authorization URL in console
- User authorizes the app and copies the code from the redirect URL
- Token stored in `tokens/youtube-token.json`
- Subsequent runs: Uses saved token

## Limitations

- YouTube API has quota limits (10,000 units per day by default)
- Each video search costs 100 units
- Each playlist item insertion costs 50 units
- For a 50-song playlist: ~7,500 units used
- Some songs may not be found on YouTube
- The app uses the first search result for each track

## Troubleshooting

### "Failed to authenticate with Spotify"

- Verify your Spotify Client ID and Client Secret
- Check that credentials are correctly set in `.env.local`

### "Failed to authenticate with YouTube"

- Ensure YouTube Data API v3 is enabled in Google Cloud Console
- Verify redirect URI matches exactly: `http://localhost:3000/oauth2callback`
- Delete `tokens/youtube-token.json` and re-authenticate

### "Quota exceeded"

- YouTube API has daily quota limits
- Wait 24 hours or request a quota increase from Google Cloud Console

### "No playlists found"

- Make sure you have playlists in your Spotify account
- Ensure you authorized the app with the correct Spotify account
- Delete `tokens/spotify-token.json` and re-authenticate

## License

MIT

## Contributing

Pull requests are welcome. For major changes, please open an issue first to discuss what you would like to change.

## Sources

- [Spotify Web API Node.js](https://github.com/thelinmichael/spotify-web-api-node)
- [Spotify Authorization Documentation](https://developer.spotify.com/documentation/web-api/concepts/authorization)
- [YouTube Data API v3](https://developers.google.com/youtube/v3)
- [Google OAuth 2.0](https://developers.google.com/youtube/v3/guides/authentication)
