# Quick Usage Guide

## Commands

### Start a New Transfer

```bash
npm run new
```

- Select a Spotify playlist
- Enter YouTube playlist name
- Transfer begins with automatic progress saving

### Resume Previous Transfer

```bash
npm run resume
```

- Loads saved state
- Shows progress summary
- Continues from last track
- Skips already transferred songs

### Legacy Single-Run Mode

```bash
npm run dev
```

- Original behavior without state management

## Understanding State Management

### What Gets Saved

- Spotify playlist ID and name
- YouTube playlist ID and name
- List of processed tracks with their status
- Current position in the transfer

### State File Location

```
state/transfer-state.json
```

### When State is Saved

- After each successful song transfer
- After each failed attempt
- When quota is exceeded

### When State is Cleared

- When transfer completes successfully
- Can be manually deleted to start fresh

## Quota Management Tips

### Daily Limits

- YouTube API: 10,000 units/day
- Search: ~100 units per song
- Add to playlist: ~50 units per song
- Approximate capacity: 65-70 songs per day

### Best Practices

1. Start transfers in the morning for full quota
2. Use `npm run resume` daily until complete
3. Monitor the progress output
4. Large playlists (300+ songs) take 4-5 days

### If You Hit Quota

```
✗ An error occurred: Error: quota exceeded

Progress saved: 68 songs transferred
Run 'npm run resume' tomorrow to continue
```

Just wait 24 hours and run:

```bash
npm run resume
```

## Troubleshooting

### "No previous transfer found to resume"

- You haven't started a transfer yet
- Or the previous transfer completed and state was cleared
- Solution: Run `npm run new` to start fresh

### Want to Start Over?

Delete the state file:

```bash
rm -rf state/
```

Then run:

```bash
npm run new
```

### Check Your Progress

The state file is JSON and human-readable:

```bash
cat state/transfer-state.json
```

Shows:

- Total tracks
- Processed tracks with status
- Success/failure counts
- Last updated timestamp

## Example Workflow

### Day 1

```bash
npm run new
# Transfers 68 songs before hitting quota
```

### Day 2

```bash
npm run resume
# Continues from song 69, transfers 68 more songs
```

### Day 3

```bash
npm run resume
# Continues from song 137, transfers remaining songs
# State automatically cleared when complete
```

## Tips for Large Playlists

1. **Monitor Progress**: Watch the success rate
2. **Check State File**: Review what's been transferred
3. **Don't Delete Tokens**: Keep `tokens/` folder intact
4. **Consistent Environment**: Use same credentials throughout
5. **Network Stability**: Stable connection prevents interruptions
