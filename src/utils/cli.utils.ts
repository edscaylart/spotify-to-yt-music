import inquirer from "inquirer";
import chalk from "chalk";
import ora, { Ora } from "ora";
import { Playlist } from "../services/spotify.service";

export class CLIUtils {
  static async selectPlaylist(playlists: Playlist[]): Promise<Playlist> {
    const choices = playlists.map((playlist) => ({
      name: `${playlist.name} (${playlist.trackCount} tracks)`,
      value: playlist,
    }));

    const answer = await inquirer.prompt([
      {
        type: "list",
        name: "playlist",
        message: "Select a Spotify playlist to transfer:",
        choices,
        pageSize: 10,
      },
    ]);

    return answer.playlist;
  }

  static async getYouTubePlaylistName(): Promise<string> {
    const answer = await inquirer.prompt([
      {
        type: "input",
        name: "playlistName",
        message: "Enter a name for the new YouTube playlist:",
        validate: (input: string) => {
          if (input.trim().length === 0) {
            return "Playlist name cannot be empty";
          }
          return true;
        },
      },
    ]);

    return answer.playlistName;
  }

  static createSpinner(text: string): Ora {
    return ora(text).start();
  }

  static success(message: string): void {
    console.log(chalk.green("✓"), message);
  }

  static error(message: string): void {
    console.log(chalk.red("✗"), message);
  }

  static info(message: string): void {
    console.log(chalk.blue("ℹ"), message);
  }

  static warn(message: string): void {
    console.log(chalk.yellow("⚠"), message);
  }

  static header(message: string): void {
    console.log("\n" + chalk.bold.cyan(message) + "\n");
  }

  static separator(): void {
    console.log(chalk.gray("─".repeat(50)));
  }
}
