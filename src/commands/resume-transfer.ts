import { SpotifyService } from "../services/spotify.service";
import { YouTubeService } from "../services/youtube.service";
import { CLIUtils } from "../utils/cli.utils";
import { StateManager, TransferState } from "../utils/state.utils";

export async function resumeTransfer(
  spotifyService: SpotifyService,
  youtubeService: YouTubeService,
): Promise<void> {
  const state = StateManager.loadState();

  if (!state) {
    CLIUtils.error("No previous transfer found to resume");
    CLIUtils.info('Start a new transfer with "npm run new"');
    return;
  }

  CLIUtils.separator();
  CLIUtils.header("📂 Resuming Previous Transfer");
  CLIUtils.info(`Spotify Playlist: ${state.spotifyPlaylistName}`);
  CLIUtils.info(`YouTube Playlist: ${state.youtubePlaylistName}`);

  const progress = StateManager.getProgress(state);
  CLIUtils.info(
    `Progress: ${progress.completed}/${state.totalTracks} completed, ${progress.failed} failed`,
  );
  CLIUtils.info(
    `Remaining: ${progress.remaining} tracks (${progress.successRate.toFixed(1)}% success rate)`,
  );
  CLIUtils.separator();

  const spinner = CLIUtils.createSpinner(
    "Fetching playlist tracks from Spotify...",
  );
  const tracks = await spotifyService.getPlaylistTracks(
    state.spotifyPlaylistId,
  );
  spinner.succeed(`Fetched ${tracks.length} tracks`);

  // Get successfully processed tracks
  const successfulIndices = new Set(
    state.processedTracks
      .filter((t) => t.status === "success")
      .map((t) => t.index),
  );

  const remainingTracks = tracks.filter(
    (_, index) => !successfulIndices.has(index),
  );

  if (remainingTracks.length === 0) {
    CLIUtils.success("All tracks have been successfully transferred!");
    CLIUtils.separator();
    StateManager.clearState();
    CLIUtils.success("State cleared. Transfer completed!");
    return;
  }

  CLIUtils.info(
    `Will process ${remainingTracks.length} tracks (including retries of failed/not found)`,
  );
  CLIUtils.separator();
  CLIUtils.header("🔄 Resuming Transfer...");

  let successCount = progress.completed;
  let failCount = progress.failed;
  let newSuccessCount = 0;
  let retriedCount = 0;

  // First pass: Process unprocessed tracks
  for (let i = 0; i < tracks.length; i++) {
    if (successfulIndices.has(i)) {
      continue;
    }

    const wasProcessedBefore = state.processedTracks.some((t) => t.index === i);
    if (wasProcessedBefore) {
      continue; // Skip failed ones for now, we'll retry them later
    }

    const track = tracks[i];
    const progress = `[${i + 1}/${tracks.length}]`;

    const searchSpinner = CLIUtils.createSpinner(
      `${progress} Searching for: ${track.title} - ${track.artist}`,
    );

    try {
      const videoId = await youtubeService.searchVideo(track);

      if (videoId) {
        const added = await youtubeService.addVideoToPlaylist(
          state.youtubePlaylistId,
          videoId,
        );

        if (added) {
          searchSpinner.succeed(
            `${progress} Added: ${track.title} - ${track.artist}`,
          );
          successCount++;
          newSuccessCount++;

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
          `Progress saved: ${newSuccessCount} new songs transferred in this session`,
        );
        CLIUtils.info(
          `Total: ${successCount}/${state.totalTracks} songs transferred`,
        );
        CLIUtils.info(
          `Run 'npm run resume' tomorrow to continue from track ${i + 1}`,
        );
        return;
      }
      throw error;
    }
  }

  // Second pass: Retry failed and not_found tracks
  const failedTracks = state.processedTracks.filter(
    (t) => t.status === "failed" || t.status === "not_found",
  );

  if (failedTracks.length > 0) {
    CLIUtils.separator();
    CLIUtils.header(`🔄 Retrying ${failedTracks.length} failed tracks...`);

    for (const failedTrack of failedTracks) {
      const i = failedTrack.index;
      const track = tracks[i];
      const progress = `[${i + 1}/${tracks.length}]`;

      const searchSpinner = CLIUtils.createSpinner(
        `${progress} Retrying: ${track.title} - ${track.artist}`,
      );

      try {
        const videoId = await youtubeService.searchVideo(track);

        if (videoId) {
          const added = await youtubeService.addVideoToPlaylist(
            state.youtubePlaylistId,
            videoId,
          );

          if (added) {
            searchSpinner.succeed(
              `${progress} ✓ Retry successful: ${track.title} - ${track.artist}`,
            );

            // Remove old failed entry and add success entry
            state.processedTracks = state.processedTracks.filter(
              (t) => t.index !== i,
            );
            state.processedTracks.push({
              index: i,
              title: track.title,
              artist: track.artist,
              status: "success",
              youtubeVideoId: videoId,
            });

            successCount++;
            newSuccessCount++;
            retriedCount++;
            failCount--;
          } else {
            searchSpinner.fail(
              `${progress} Still failed: ${track.title} - ${track.artist}`,
            );
          }
        } else {
          searchSpinner.fail(
            `${progress} Still not found: ${track.title} - ${track.artist}`,
          );
        }

        StateManager.saveState(state);
        await new Promise((resolve) => setTimeout(resolve, 300));
      } catch (error: any) {
        if (error.message && error.message.includes("quota")) {
          searchSpinner.fail(`${progress} Quota exceeded during retry`);
          CLIUtils.separator();
          CLIUtils.warn("YouTube API quota exceeded during retry phase!");
          CLIUtils.info(
            `Progress saved: ${newSuccessCount} songs transferred (${retriedCount} retried successfully)`,
          );
          CLIUtils.info(
            `Total: ${successCount}/${state.totalTracks} songs transferred`,
          );
          CLIUtils.info("Run 'npm run resume' tomorrow to continue retrying");
          return;
        }
        throw error;
      }
    }
  }

  // Check if all tracks are now successful
  const finalProgress = StateManager.getProgress(state);
  CLIUtils.separator();
  CLIUtils.header("📊 Transfer Summary");
  CLIUtils.success(`Successfully transferred: ${successCount} songs`);
  CLIUtils.info(
    `New songs in this session: ${newSuccessCount} (${retriedCount} from retries)`,
  );

  if (finalProgress.failed > 0) {
    CLIUtils.warn(
      `Still failed: ${finalProgress.failed} songs (will retry on next resume)`,
    );
    CLIUtils.info(`Total tracks processed: ${state.totalTracks}`);
    CLIUtils.separator();
    CLIUtils.info(
      "State preserved. Run 'npm run resume' to retry failed tracks",
    );
  } else {
    CLIUtils.info(`Total tracks processed: ${state.totalTracks}`);
    CLIUtils.separator();
    StateManager.clearState();
    CLIUtils.success("All tracks successfully transferred! State cleared.");
  }
}
