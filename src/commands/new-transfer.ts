import { SpotifyService } from "../services/spotify.service";
import { YouTubeService } from "../services/youtube.service";
import { CLIUtils } from "../utils/cli.utils";
import { StateManager, TransferState } from "../utils/state.utils";

export async function newTransfer(
  spotifyService: SpotifyService,
  youtubeService: YouTubeService,
): Promise<void> {
  CLIUtils.separator();

  const spinner = CLIUtils.createSpinner("Fetching your Spotify playlists...");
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

  const trackSpinner = CLIUtils.createSpinner(
    "Fetching playlist tracks from Spotify...",
  );
  const tracks = await spotifyService.getPlaylistTracks(selectedPlaylist.id);
  trackSpinner.succeed(`Fetched ${tracks.length} tracks`);

  const youtubePlaylistName = await CLIUtils.getYouTubePlaylistName();

  CLIUtils.separator();

  const playlistSpinner = CLIUtils.createSpinner(
    "Creating YouTube playlist...",
  );
  const youtubePlaylistId = await youtubeService.createPlaylist(
    youtubePlaylistName,
    `Transferred from Spotify playlist: ${selectedPlaylist.name}`,
  );
  playlistSpinner.succeed(`Created YouTube playlist: ${youtubePlaylistName}`);

  // Initialize state
  const state: TransferState = {
    spotifyPlaylistId: selectedPlaylist.id,
    spotifyPlaylistName: selectedPlaylist.name,
    youtubePlaylistId,
    youtubePlaylistName,
    totalTracks: tracks.length,
    processedTracks: [],
    lastUpdated: new Date().toISOString(),
  };

  StateManager.saveState(state);

  CLIUtils.separator();
  CLIUtils.header("🔄 Transferring songs...");
  CLIUtils.info("Progress will be saved. You can resume if interrupted.");

  let successCount = 0;
  let failCount = 0;

  for (let i = 0; i < tracks.length; i++) {
    const track = tracks[i];
    const progress = `[${i + 1}/${tracks.length}]`;

    const searchSpinner = CLIUtils.createSpinner(
      `${progress} Searching for: ${track.title} - ${track.artist}`,
    );

    try {
      const videoId = await youtubeService.searchVideo(track);

      if (videoId) {
        const added = await youtubeService.addVideoToPlaylist(
          youtubePlaylistId,
          videoId,
        );

        if (added) {
          searchSpinner.succeed(
            `${progress} Added: ${track.title} - ${track.artist}`,
          );
          successCount++;

          state.processedTracks.push({
            index: i,
            title: track.title,
            artist: track.artist,
            status: "success",
            youtubeVideoId: videoId,
          });
        } else {
          searchSpinner.fail(
            `${progress} Failed to add: ${track.title} - ${track.artist}`,
          );
          failCount++;

          state.processedTracks.push({
            index: i,
            title: track.title,
            artist: track.artist,
            status: "failed",
            youtubeVideoId: videoId,
          });
        }
      } else {
        searchSpinner.fail(
          `${progress} Not found: ${track.title} - ${track.artist}`,
        );
        failCount++;

        state.processedTracks.push({
          index: i,
          title: track.title,
          artist: track.artist,
          status: "not_found",
        });
      }

      StateManager.saveState(state);
      await new Promise((resolve) => setTimeout(resolve, 300));
    } catch (error: any) {
      if (error.message && error.message.includes("quota")) {
        searchSpinner.fail(`${progress} Quota exceeded`);
        CLIUtils.separator();
        CLIUtils.warn("YouTube API quota exceeded!");
        CLIUtils.info(
          `Progress saved: ${successCount} songs transferred successfully`,
        );
        CLIUtils.info(
          `Run 'npm run resume' tomorrow to continue from track ${i + 1}`,
        );
        return;
      }
      throw error;
    }
  }

  CLIUtils.separator();
  CLIUtils.header("📊 Transfer Complete!");
  CLIUtils.success(`Successfully transferred: ${successCount} songs`);

  if (failCount > 0) {
    CLIUtils.warn(`Failed to transfer: ${failCount} songs`);
    CLIUtils.info(`Total tracks processed: ${tracks.length}`);
    CLIUtils.separator();
    CLIUtils.info(
      "State preserved. Run 'npm run resume' to retry failed/not found tracks",
    );
  } else {
    CLIUtils.info(`Total tracks processed: ${tracks.length}`);
    CLIUtils.separator();
    StateManager.clearState();
    CLIUtils.success("All tracks successfully transferred! State cleared.");
  }
}
