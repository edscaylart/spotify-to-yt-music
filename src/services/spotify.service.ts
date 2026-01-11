import SpotifyWebApi from "spotify-web-api-node";
import * as fs from "fs";
import * as path from "path";

const SPOTIFY_TOKEN_PATH = path.join(
  process.cwd(),
  "tokens",
  "spotify-token.json",
);
const SCOPES = ["playlist-read-private", "playlist-read-collaborative"];
const TOKEN_ENDPOINT = "https://accounts.spotify.com/api/token";

export interface Playlist {
  id: string;
  name: string;
  trackCount: number;
}

export interface Track {
  title: string;
  artist: string;
  album: string;
}

interface SpotifyAccessTokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  scope: string;
}

export class SpotifyService {
  private spotifyApi: SpotifyWebApi;
  private clientId: string;
  private clientSecret: string;
  private refreshToken: string;

  constructor(clientId: string, clientSecret: string, refreshToken: string) {
    this.clientId = clientId;
    this.clientSecret = clientSecret;
    this.refreshToken = refreshToken;

    this.spotifyApi = new SpotifyWebApi({
      clientId,
      clientSecret,
      redirectUri: "http://localhost:8888/callback",
    });
  }

  private async getAccessToken(): Promise<string> {
    const basic = Buffer.from(`${this.clientId}:${this.clientSecret}`).toString(
      "base64",
    );

    const response = await fetch(TOKEN_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Authorization: `Basic ${basic}`,
      },
      body: new URLSearchParams({
        grant_type: "refresh_token",
        refresh_token: this.refreshToken,
      }),
    });

    if (!response.ok) {
      throw new Error("Failed to fetch access token");
    }

    const data = (await response.json()) as SpotifyAccessTokenResponse;
    return data.access_token;
  }

  async authenticate(): Promise<void> {
    const accessToken = await this.getAccessToken();
    this.spotifyApi.setAccessToken(accessToken);
  }

  // FUTURE: Manual authentication flow for obtaining initial refresh token
  // Kept for reference if needed to generate refresh token initially
  async authenticateManual(): Promise<void> {
    if (fs.existsSync(SPOTIFY_TOKEN_PATH)) {
      const token = JSON.parse(fs.readFileSync(SPOTIFY_TOKEN_PATH, "utf-8"));
      this.spotifyApi.setAccessToken(token.access_token);
      if (token.refresh_token) {
        this.spotifyApi.setRefreshToken(token.refresh_token);
      }
      return;
    }

    const authUrl = this.spotifyApi.createAuthorizeURL(SCOPES, "state");

    console.log("\nAuthorize this app by visiting this URL:");
    console.log(authUrl);
    console.log(
      "\nAfter authorization, copy the code from the URL and paste it here.",
    );

    const readline = require("readline").createInterface({
      input: process.stdin,
      output: process.stdout,
    });

    return new Promise((resolve, reject) => {
      readline.question("Enter the code: ", async (code: string) => {
        readline.close();
        try {
          const data = await this.spotifyApi.authorizationCodeGrant(code);
          this.spotifyApi.setAccessToken(data.body.access_token);
          this.spotifyApi.setRefreshToken(data.body.refresh_token);

          const tokens = {
            access_token: data.body.access_token,
            refresh_token: data.body.refresh_token,
          };

          if (!fs.existsSync(path.dirname(SPOTIFY_TOKEN_PATH))) {
            fs.mkdirSync(path.dirname(SPOTIFY_TOKEN_PATH), { recursive: true });
          }
          fs.writeFileSync(SPOTIFY_TOKEN_PATH, JSON.stringify(tokens));
          console.log("Token stored to", SPOTIFY_TOKEN_PATH);
          resolve();
        } catch (error) {
          reject(new Error(`Failed to authenticate with Spotify: ${error}`));
        }
      });
    });
  }

  async getUserPlaylists(): Promise<Playlist[]> {
    try {
      const data = await this.spotifyApi.getUserPlaylists();
      return data.body.items.map((playlist: any) => ({
        id: playlist.id,
        name: playlist.name,
        trackCount: playlist.tracks.total,
      }));
    } catch (error) {
      throw new Error(`Failed to fetch playlists: ${error}`);
    }
  }

  async getPlaylistTracks(playlistId: string): Promise<Track[]> {
    try {
      const tracks: Track[] = [];
      let offset = 0;
      const limit = 100;
      let hasMore = true;

      while (hasMore) {
        const data = await this.spotifyApi.getPlaylistTracks(playlistId, {
          offset,
          limit,
        });

        const items = data.body.items;
        items.forEach((item: any) => {
          if (item.track && item.track.name) {
            tracks.push({
              title: item.track.name,
              artist: item.track.artists
                .map((artist: any) => artist.name)
                .join(", "),
              album: item.track.album.name,
            });
          }
        });

        hasMore = data.body.next !== null;
        offset += limit;
      }

      return tracks;
    } catch (error) {
      throw new Error(`Failed to fetch playlist tracks: ${error}`);
    }
  }
}
