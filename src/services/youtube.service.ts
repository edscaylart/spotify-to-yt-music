import { google, youtube_v3 } from "googleapis";
import { OAuth2Client } from "google-auth-library";
import * as fs from "fs";
import * as path from "path";
import { Track } from "./spotify.service";

const TOKEN_PATH = path.join(process.cwd(), "tokens", "youtube-token.json");
const SCOPES = ["https://www.googleapis.com/auth/youtube"];

export class YouTubeService {
  private oauth2Client: OAuth2Client;
  private youtube: youtube_v3.Youtube;

  constructor(clientId: string, clientSecret: string) {
    this.oauth2Client = new google.auth.OAuth2(
      clientId,
      clientSecret,
      "http://localhost:3000/oauth2callback",
    );

    this.youtube = google.youtube({
      version: "v3",
      auth: this.oauth2Client,
    });
  }

  async authenticate(): Promise<void> {
    if (fs.existsSync(TOKEN_PATH)) {
      try {
        const token = JSON.parse(fs.readFileSync(TOKEN_PATH, "utf-8"));
        this.oauth2Client.setCredentials(token);

        // Test if token is valid by making a simple request
        await this.youtube.channels.list({
          part: ["id"],
          mine: true,
        });

        return;
      } catch (error: any) {
        // Token is invalid or expired, delete it and re-authenticate
        console.log(
          "\n⚠ YouTube token expired or invalid. Re-authentication required.",
        );
        fs.unlinkSync(TOKEN_PATH);
        // Continue to authentication flow below
      }
    }

    const authUrl = this.oauth2Client.generateAuthUrl({
      access_type: "offline",
      scope: SCOPES,
    });

    console.log("\n=== YouTube Authorization Required ===");
    console.log("\n1. Visit this URL in your browser:");
    console.log(authUrl);
    console.log(
      "\n2. After authorization, you'll be redirected to a URL like:",
    );
    console.log(
      "   http://localhost:3000/oauth2callback?code=YOUR_CODE_HERE&scope=...",
    );
    console.log("\n3. Copy ONLY the code parameter (the part after 'code=')");
    console.log(
      "   Example: 4/0ATX87lNLkmFD-DIeJeAzIXpA9TJ3aGLVpM0TQawF8gnp4YP...",
    );
    console.log("\n");

    const readline = require("readline").createInterface({
      input: process.stdin,
      output: process.stdout,
    });

    return new Promise((resolve, reject) => {
      readline.question("Paste the code here: ", async (input: string) => {
        readline.close();
        try {
          // Extract code from URL if user pasted the full URL
          let code = input.trim();
          if (code.includes("localhost:3000/oauth2callback?code=")) {
            const match = code.match(/code=([^&]+)/);
            if (match) {
              code = match[1];
              console.log("\nExtracted code from URL");
            }
          }

          const { tokens } = await this.oauth2Client.getToken(code);
          this.oauth2Client.setCredentials(tokens);

          if (!fs.existsSync(path.dirname(TOKEN_PATH))) {
            fs.mkdirSync(path.dirname(TOKEN_PATH), { recursive: true });
          }
          fs.writeFileSync(TOKEN_PATH, JSON.stringify(tokens));
          console.log("✓ Token stored to", TOKEN_PATH);
          resolve();
        } catch (error) {
          reject(new Error(`Failed to retrieve access token: ${error}`));
        }
      });
    });
  }

  async createPlaylist(
    name: string,
    description: string = "",
  ): Promise<string> {
    try {
      const response = await this.youtube.playlists.insert({
        part: ["snippet", "status"],
        requestBody: {
          snippet: {
            title: name,
            description:
              description ||
              `Transferred from Spotify - ${new Date().toLocaleDateString()}`,
          },
          status: {
            privacyStatus: "private",
          },
        },
      });

      return response.data.id!;
    } catch (error) {
      throw new Error(`Failed to create playlist: ${error}`);
    }
  }

  async searchVideo(track: Track): Promise<string | null> {
    try {
      const searchQuery = `${track.title} ${track.artist}`;
      const response = await this.youtube.search.list({
        part: ["snippet"],
        q: searchQuery,
        type: ["video"],
        maxResults: 1,
        videoCategoryId: "10", // Music category
      });

      if (response.data.items && response.data.items.length > 0) {
        return response.data.items[0].id?.videoId || null;
      }

      return null;
    } catch (error) {
      console.error(
        `Failed to search for "${track.title}" by ${track.artist}: ${error}`,
      );
      return null;
    }
  }

  async addVideoToPlaylist(
    playlistId: string,
    videoId: string,
  ): Promise<boolean> {
    try {
      await this.youtube.playlistItems.insert({
        part: ["snippet"],
        requestBody: {
          snippet: {
            playlistId,
            resourceId: {
              kind: "youtube#video",
              videoId,
            },
          },
        },
      });

      return true;
    } catch (error) {
      console.error(`Failed to add video to playlist: ${error}`);
      return false;
    }
  }
}
