import * as dotenv from "dotenv";
import { SpotifyService } from "./services/spotify.service";
import { YouTubeService } from "./services/youtube.service";
import { CLIUtils } from "./utils/cli.utils";
import { resumeTransfer } from "./commands/resume-transfer";

dotenv.config({ path: ".env.local" });

interface Config {
  spotifyClientId: string;
  spotifyClientSecret: string;
  spotifyRefreshToken: string;
  googleClientId: string;
  googleClientSecret: string;
}

function validateConfig(): Config {
  const config: Config = {
    spotifyClientId: process.env.SPOTIFY_CLIENT_ID || "",
    spotifyClientSecret: process.env.SPOTIFY_CLIENT_SECRET || "",
    spotifyRefreshToken: process.env.SPOTIFY_REFRESH_TOKEN || "",
    googleClientId: process.env.GOOGLE_CLIENT_ID || "",
    googleClientSecret: process.env.GOOGLE_CLIENT_SECRET || "",
  };

  const missingVars: string[] = [];
  if (!config.spotifyClientId) missingVars.push("SPOTIFY_CLIENT_ID");
  if (!config.spotifyClientSecret) missingVars.push("SPOTIFY_CLIENT_SECRET");
  if (!config.spotifyRefreshToken) missingVars.push("SPOTIFY_REFRESH_TOKEN");
  if (!config.googleClientId) missingVars.push("GOOGLE_CLIENT_ID");
  if (!config.googleClientSecret) missingVars.push("GOOGLE_CLIENT_SECRET");

  if (missingVars.length > 0) {
    CLIUtils.error(
      `Missing required environment variables: ${missingVars.join(", ")}`,
    );
    process.exit(1);
  }

  return config;
}

async function main() {
  try {
    CLIUtils.header("🎵 Spotify to YouTube - Resume Transfer 🎵");

    const config = validateConfig();

    const spotifyService = new SpotifyService(
      config.spotifyClientId,
      config.spotifyClientSecret,
      config.spotifyRefreshToken,
    );

    const youtubeService = new YouTubeService(
      config.googleClientId,
      config.googleClientSecret,
    );

    let spinner = CLIUtils.createSpinner("Authenticating with Spotify...");
    await spotifyService.authenticate();
    spinner.succeed("Authenticated with Spotify");

    spinner = CLIUtils.createSpinner("Authenticating with YouTube...");
    await youtubeService.authenticate();
    spinner.succeed("Authenticated with YouTube");

    await resumeTransfer(spotifyService, youtubeService);
  } catch (error) {
    CLIUtils.error(`An error occurred: ${error}`);
    process.exit(1);
  }
}

main();
