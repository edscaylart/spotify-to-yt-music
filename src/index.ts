import * as dotenv from "dotenv";
import { SpotifyService } from "./services/spotify.service";
import { YouTubeService } from "./services/youtube.service";
import { CLIUtils } from "./utils/cli.utils";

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
    CLIUtils.header("🎵 Spotify to YouTube Playlist Transfer 🎵");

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

    CLIUtils.separator();

    spinner = CLIUtils.createSpinner("Fetching your Spotify playlists...");
    const playlists = await spotifyService.getUserPlaylists();
    spinner.succeed(`Found ${playlists.length} playlists`);

    if (playlists.length === 0) {
      CLIUtils.warn("No playlists found in your Spotify account");
      return;
    }

    const selectedPlaylist = await CLIUtils.selectPlaylist(playlists);
    CLIUtils.info(
      `Selected: ${selectedPlaylist.name} (${selectedPlaylist.trackCount} tracks)`,
    );

    CLIUtils.separator();

    spinner = CLIUtils.createSpinner(
      "Fetching playlist tracks from Spotify...",
    );
    const tracks = await spotifyService.getPlaylistTracks(selectedPlaylist.id);
    spinner.succeed(`Fetched ${tracks.length} tracks`);

    const youtubePlaylistName = await CLIUtils.getYouTubePlaylistName();

    CLIUtils.separator();

    spinner = CLIUtils.createSpinner("Creating YouTube playlist...");
    const youtubePlaylistId = await youtubeService.createPlaylist(
      youtubePlaylistName,
      `Transferred from Spotify playlist: ${selectedPlaylist.name}`,
    );
    spinner.succeed(`Created YouTube playlist: ${youtubePlaylistName}`);

    CLIUtils.separator();
    CLIUtils.header("🔄 Transferring songs...");

    let successCount = 0;
    let failCount = 0;

    for (let i = 0; i < tracks.length; i++) {
      const track = tracks[i];
      const progress = `[${i + 1}/${tracks.length}]`;

      spinner = CLIUtils.createSpinner(
        `${progress} Searching for: ${track.title} - ${track.artist}`,
      );

      const videoId = await youtubeService.searchVideo(track);

      if (videoId) {
        const added = await youtubeService.addVideoToPlaylist(
          youtubePlaylistId,
          videoId,
        );

        if (added) {
          spinner.succeed(
            `${progress} Added: ${track.title} - ${track.artist}`,
          );
          successCount++;
        } else {
          spinner.fail(
            `${progress} Failed to add: ${track.title} - ${track.artist}`,
          );
          failCount++;
        }
      } else {
        spinner.fail(`${progress} Not found: ${track.title} - ${track.artist}`);
        failCount++;
      }

      await new Promise((resolve) => setTimeout(resolve, 300));
    }

    CLIUtils.separator();
    CLIUtils.header("📊 Transfer Summary");
    CLIUtils.success(`Successfully transferred: ${successCount} songs`);

    if (failCount > 0) {
      CLIUtils.warn(`Failed to transfer: ${failCount} songs`);
    }

    CLIUtils.info(`Total tracks processed: ${tracks.length}`);
    CLIUtils.separator();
  } catch (error) {
    CLIUtils.error(`An error occurred: ${error}`);
    process.exit(1);
  }
}

main();
