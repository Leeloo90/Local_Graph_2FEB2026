const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const ffmpeg = require('fluent-ffmpeg');
const chokidar = require('chokidar');

// =============================================================================
// DATABASE INITIALIZATION (v4.5 Schema)
// =============================================================================

const dbPath = path.join(app.getPath('userData'), 'story_graph_master.db');
const db = new Database(dbPath);

// Create directories for app assets
const appDataPath = app.getPath('userData');
const projectThumbnailsPath = path.join(appDataPath, 'project_thumbnails');
const mediaThumbnailsPath = path.join(appDataPath, 'media_thumbnails');

// Ensure directories exist
if (!fs.existsSync(projectThumbnailsPath)) {
  fs.mkdirSync(projectThumbnailsPath, { recursive: true });
}
if (!fs.existsSync(mediaThumbnailsPath)) {
  fs.mkdirSync(mediaThumbnailsPath, { recursive: true });
}

// Enable foreign keys
db.pragma('foreign_keys = ON');

function initializeDatabase() {
  db.exec(`
    -- 1. PROJECTS TABLE
    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      client_name TEXT,
      company_name TEXT,
      description TEXT,
      default_fps REAL,
      default_resolution TEXT,
      image_path TEXT,
      status TEXT DEFAULT 'Active',
      transcripts_folder_path TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      modified_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- 2. BINS TABLE (Hierarchical Organization)
    CREATE TABLE IF NOT EXISTS bins (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      parent_id TEXT,
      name TEXT NOT NULL,
      colour TEXT DEFAULT 'grey',
      bin_type TEXT DEFAULT 'bin',
      FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
      FOREIGN KEY (parent_id) REFERENCES bins(id) ON DELETE CASCADE
    );

    -- 3. MEDIA LIBRARY TABLE
    CREATE TABLE IF NOT EXISTS media_library (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      bin_id TEXT,
      file_name TEXT NOT NULL,
      clean_name TEXT NOT NULL,
      file_path TEXT NOT NULL,
      media_type TEXT,
      fps REAL,
      width INTEGER,
      height INTEGER,
      duration TEXT,
      file_start_tc TEXT,
      total_frames REAL,
      file_size INTEGER,
      date_created DATETIME,
      metadata_raw TEXT,
      has_transcript INTEGER DEFAULT 0,
      waveform_data TEXT,
      audio_channels INTEGER,
      thumbnail_path TEXT,
      processing_status TEXT DEFAULT 'pending',
      FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
      FOREIGN KEY (bin_id) REFERENCES bins(id) ON DELETE SET NULL
    );

    -- 4. TRANSCRIPT SEGMENTS TABLE
    CREATE TABLE IF NOT EXISTS transcript_segments (
      id TEXT PRIMARY KEY,
      asset_id TEXT NOT NULL,
      speaker TEXT DEFAULT 'unknown',
      segment_text TEXT,
      time_in TEXT,
      time_out TEXT,
      FOREIGN KEY (asset_id) REFERENCES media_library(id) ON DELETE CASCADE
    );

    -- 5. TRANSCRIPT WORDS TABLE
    CREATE TABLE IF NOT EXISTS transcript_words (
      id TEXT PRIMARY KEY,
      asset_id TEXT NOT NULL,
      segment_id TEXT NOT NULL,
      word TEXT,
      speaker TEXT DEFAULT 'unknown',
      time_in TEXT,
      time_out TEXT,
      word_map INTEGER,
      FOREIGN KEY (asset_id) REFERENCES media_library(id) ON DELETE CASCADE,
      FOREIGN KEY (segment_id) REFERENCES transcript_segments(id) ON DELETE CASCADE
    );

    -- 6. CANVASES TABLE (Future Narrative Work)
    CREATE TABLE IF NOT EXISTS canvases (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      name TEXT NOT NULL,
      description TEXT,
      fps REAL,
      resolution TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
    );

    -- 7. CONTAINERS TABLE
    CREATE TABLE IF NOT EXISTS containers (
      id TEXT PRIMARY KEY,
      canvas_id TEXT NOT NULL,
      parent_id TEXT,
      parent_container_id TEXT,
      variation_container_id TEXT,
      variation_id INTEGER DEFAULT 1,
      name TEXT,
      description TEXT,
      class TEXT CHECK(class IN ('ACT', 'SCENE')),
      type TEXT DEFAULT 'origin',
      time_in TEXT,
      time_out TEXT,
      drift REAL DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (canvas_id) REFERENCES canvases(id) ON DELETE CASCADE,
      FOREIGN KEY (parent_container_id) REFERENCES containers(id) ON DELETE CASCADE
    );

    -- 8. NODES TABLE
    CREATE TABLE IF NOT EXISTS nodes (
      id TEXT PRIMARY KEY,
      canvas_id TEXT NOT NULL,
      container_id TEXT,
      asset_id TEXT NOT NULL,
      parent_id TEXT,
      type TEXT,
      anchor_type TEXT,
      ui_track_lane INTEGER DEFAULT 1,
      media_in TEXT,
      media_out TEXT,
      time_in TEXT,
      time_out TEXT,
      active_channels TEXT,
      playback_rate REAL DEFAULT 1.0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      modified_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (canvas_id) REFERENCES canvases(id) ON DELETE CASCADE,
      FOREIGN KEY (container_id) REFERENCES containers(id) ON DELETE CASCADE,
      FOREIGN KEY (asset_id) REFERENCES media_library(id) ON DELETE CASCADE,
      FOREIGN KEY (parent_id) REFERENCES nodes(id) ON DELETE SET NULL
    );
  `);
}

initializeDatabase();

// Migration: Add thumbnail_path column if it doesn't exist
try {
  const tableInfo = db.pragma('table_info(media_library)');
  const hasThumbnailPath = tableInfo.some(col => col.name === 'thumbnail_path');

  if (!hasThumbnailPath) {
    console.log('Running migration: Adding thumbnail_path column to media_library');
    db.prepare('ALTER TABLE media_library ADD COLUMN thumbnail_path TEXT').run();
  }
} catch (error) {
  console.error('Migration error:', error);
}

// Migration: Add waveform_data column if it doesn't exist
try {
  const tableInfo = db.pragma('table_info(media_library)');
  const hasWaveformData = tableInfo.some(col => col.name === 'waveform_data');

  if (!hasWaveformData) {
    console.log('Running migration: Adding waveform_data column to media_library');
    db.prepare('ALTER TABLE media_library ADD COLUMN waveform_data TEXT').run();
  }
} catch (error) {
  console.error('Migration error (waveform_data):', error);
}

// Migration: Add processing_status column if it doesn't exist
try {
  const tableInfo = db.pragma('table_info(media_library)');
  const hasProcessingStatus = tableInfo.some(col => col.name === 'processing_status');

  if (!hasProcessingStatus) {
    console.log('Running migration: Adding processing_status column to media_library');
    db.prepare("ALTER TABLE media_library ADD COLUMN processing_status TEXT DEFAULT 'complete'").run();
  }
} catch (error) {
  console.error('Migration error (processing_status):', error);
}

// Migration: Add bin_type column to bins if it doesn't exist
try {
  const tableInfo = db.pragma('table_info(bins)');
  const hasBinType = tableInfo.some(col => col.name === 'bin_type');

  if (!hasBinType) {
    console.log('Running migration: Adding bin_type column to bins');
    db.prepare("ALTER TABLE bins ADD COLUMN bin_type TEXT DEFAULT 'bin'").run();
  }
} catch (error) {
  console.error('Migration error (bin_type):', error);
}

// Migration: Add classification column to media_library if it doesn't exist
try {
  const tableInfo = db.pragma('table_info(media_library)');
  const hasClassification = tableInfo.some(col => col.name === 'classification');

  if (!hasClassification) {
    console.log('Running migration: Adding classification column to media_library');
    db.prepare("ALTER TABLE media_library ADD COLUMN classification TEXT").run();
  }
} catch (error) {
  console.error('Migration error (classification):', error);
}

// Migration: Add asset_shot_type column to media_library if it doesn't exist
try {
  const tableInfo = db.pragma('table_info(media_library)');
  const hasShotType = tableInfo.some(col => col.name === 'asset_shot_type');

  if (!hasShotType) {
    console.log('Running migration: Adding asset_shot_type column to media_library');
    db.prepare("ALTER TABLE media_library ADD COLUMN asset_shot_type TEXT").run();
  }
} catch (error) {
  console.error('Migration error (asset_shot_type):', error);
}

// Migration: Add asset_keywords column to media_library if it doesn't exist
try {
  const tableInfo = db.pragma('table_info(media_library)');
  const hasKeywords = tableInfo.some(col => col.name === 'asset_keywords');

  if (!hasKeywords) {
    console.log('Running migration: Adding asset_keywords column to media_library');
    db.prepare("ALTER TABLE media_library ADD COLUMN asset_keywords TEXT").run();
  }
} catch (error) {
  console.error('Migration error (asset_keywords):', error);
}

// =============================================================================
// ELECTRON WINDOW SETUP
// =============================================================================

let mainWindow;
const transcriptWatchers = new Map(); // Track active watchers per project
let backgroundProcessingCount = 0; // Track number of items being processed in background

/**
 * Process media assets in background (thumbnails and waveforms)
 * @param {string} mediaId - Media asset ID
 * @param {string} filePath - Path to media file
 * @param {string} mediaCategory - 'video', 'audio', or 'image'
 * @param {number} audioChannels - Number of audio channels
 */
async function processMediaInBackground(mediaId, filePath, mediaCategory, audioChannels) {
  backgroundProcessingCount++;
  notifyBackgroundStatus();

  let thumbnailPath = null;
  let waveformData = null;
  let processingStatus = 'complete';

  try {
    if (mediaCategory === 'image') {
      // Generate image thumbnail
      thumbnailPath = await generateImageThumbnail(filePath, mediaId);
    } else if (mediaCategory === 'audio') {
      // Generate waveform for audio files
      waveformData = await generateWaveformData(filePath, audioChannels);
    } else {
      // VIDEO: Generate both thumbnail and waveform
      thumbnailPath = await generateVideoThumbnail(filePath, mediaId);
      if (audioChannels > 0) {
        waveformData = await generateWaveformData(filePath, audioChannels);
      }
    }
  } catch (error) {
    console.error(`Background processing error for ${mediaId}:`, error.message);
    processingStatus = 'error';
  }

  // Update database with results
  try {
    db.prepare(`
      UPDATE media_library
      SET thumbnail_path = ?, waveform_data = ?, processing_status = ?
      WHERE id = ?
    `).run(thumbnailPath, waveformData, processingStatus, mediaId);

    // Get updated record
    const updatedMedia = db.prepare('SELECT * FROM media_library WHERE id = ?').get(mediaId);

    // Notify renderer
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('media:updated', updatedMedia);
    }

    console.log(`Background processing complete for ${mediaId}: status=${processingStatus}`);
  } catch (dbError) {
    console.error(`Database update error for ${mediaId}:`, dbError.message);
  }

  backgroundProcessingCount--;
  notifyBackgroundStatus();
}

/**
 * Notify renderer of background processing status
 */
function notifyBackgroundStatus() {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('background:status', {
      processing: backgroundProcessingCount > 0,
      count: backgroundProcessingCount
    });
  }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1600,
    height: 1000,
    backgroundColor: '#1a1a1a',
    webPreferences: {
      preload: path.join(__dirname, '../preload/preload.js'),
      nodeIntegration: false,
      contextIsolation: true
    },
    titleBarStyle: 'hidden',
    trafficLightPosition: { x: 10, y: 10 }
  });

  mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'));
  mainWindow.webContents.openDevTools();
}

app.on('ready', createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    // Stop all watchers before quitting
    transcriptWatchers.forEach(watcher => watcher.close());
    db.close();
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});

// =============================================================================
// FORENSIC TRANSCRIPT PROCESSING ENGINE
// =============================================================================

function processSrtx(assetId, filePath) {
  const content = fs.readFileSync(filePath, 'utf8');
  const lines = content.split(/\r?\n/);

  let lastSpeaker = null;
  let currentSegmentId = null;
  let currentSegmentText = '';
  let currentSegmentTimeIn = null;
  let currentSegmentTimeOut = null;

  const insertSegment = db.prepare(`
    INSERT INTO transcript_segments (id, asset_id, speaker, segment_text, time_in, time_out)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const updateSegment = db.prepare(`
    UPDATE transcript_segments
    SET segment_text = ?, time_out = ?
    WHERE id = ?
  `);

  const insertWord = db.prepare(`
    INSERT INTO transcript_words (id, asset_id, segment_id, word, speaker, time_in, time_out, word_map)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const getWordCount = db.prepare(`
    SELECT COUNT(*) as count FROM transcript_words WHERE segment_id = ?
  `);

  const updateAsset = db.prepare(`
    UPDATE media_library SET has_transcript = 1 WHERE id = ?
  `);

  // Delete existing transcripts for this asset
  db.prepare('DELETE FROM transcript_words WHERE asset_id = ?').run(assetId);
  db.prepare('DELETE FROM transcript_segments WHERE asset_id = ?').run(assetId);

  db.transaction(() => {
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();

      // Check if this is a sequence number line
      if (/^\d+$/.test(line)) {
        const timeRange = lines[i + 1];
        if (!timeRange || !timeRange.includes(' --> ')) continue;

        const [timeIn, timeOut] = timeRange.split(' --> ').map(t => t.trim());

        let speaker = "unknown";
        let wordLineIndex = i + 2;

        // Check if next line is speaker identification
        if (lines[i + 2] && lines[i + 2].trim().startsWith("Speaker")) {
          speaker = lines[i + 2].trim();
          wordLineIndex = i + 3;
        }

        const word = lines[wordLineIndex]?.trim() || "";

        // If speaker changed, create new segment
        if (speaker !== lastSpeaker) {
          // Save previous segment if exists
          if (currentSegmentId) {
            updateSegment.run(currentSegmentText.trim(), currentSegmentTimeOut, currentSegmentId);
          }

          // Create new segment
          currentSegmentId = uuidv4();
          currentSegmentText = word;
          currentSegmentTimeIn = timeIn;
          currentSegmentTimeOut = timeOut;

          insertSegment.run(
            currentSegmentId,
            assetId,
            speaker,
            word,
            timeIn,
            timeOut
          );
        } else {
          // Continue current segment
          currentSegmentText += ' ' + word;
          currentSegmentTimeOut = timeOut;
        }

        // Insert word
        const wordMapCount = getWordCount.get(currentSegmentId).count;
        insertWord.run(
          uuidv4(),
          assetId,
          currentSegmentId,
          word,
          speaker,
          timeIn,
          timeOut,
          wordMapCount + 1
        );

        lastSpeaker = speaker;
        i = wordLineIndex; // Skip to next entry
      }
    }

    // Update final segment
    if (currentSegmentId) {
      updateSegment.run(currentSegmentText.trim(), currentSegmentTimeOut, currentSegmentId);
    }

    // Mark asset as having transcript
    updateAsset.run(assetId);
  })();
}

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

/**
 * Copy project thumbnail to app data directory
 * @param {string} sourcePath - Original image path
 * @param {string} projectId - Project UUID
 * @returns {string} Internal path to copied image
 */
function copyProjectThumbnail(sourcePath, projectId) {
  if (!sourcePath || !fs.existsSync(sourcePath)) {
    return null;
  }

  const ext = path.extname(sourcePath);
  const fileName = `${projectId}${ext}`;
  const destPath = path.join(projectThumbnailsPath, fileName);

  try {
    fs.copyFileSync(sourcePath, destPath);
    return destPath;
  } catch (error) {
    console.error('Error copying thumbnail:', error);
    return null;
  }
}

/**
 * Generate video thumbnail by extracting first frame
 * @param {string} videoPath - Path to video file
 * @param {string} mediaId - Media UUID
 * @returns {Promise<string|null>} Path to generated thumbnail or null if error
 */
function generateVideoThumbnail(videoPath, mediaId) {
  return new Promise((resolve, reject) => {
    if (!videoPath || !fs.existsSync(videoPath)) {
      return resolve(null);
    }

    const thumbnailFileName = `${mediaId}.jpg`;
    const thumbnailPath = path.join(mediaThumbnailsPath, thumbnailFileName);

    ffmpeg(videoPath)
      .screenshots({
        timestamps: ['00:00:00.001'], // Extract frame at 1ms
        filename: thumbnailFileName,
        folder: mediaThumbnailsPath,
        size: '320x?', // Width 320px, height auto-scaled
      })
      .on('end', () => {
        console.log(`Thumbnail generated: ${thumbnailFileName}`);
        resolve(thumbnailPath);
      })
      .on('error', (err) => {
        console.error(`Error generating thumbnail for ${path.basename(videoPath)}:`, err.message);
        resolve(null); // Don't reject, just return null
      });
  });
}

/**
 * Generate multichannel waveform data from audio in a media file
 * Extracts audio samples per channel and downsamples to normalized amplitude arrays (0.0 to 1.0)
 * @param {string} filePath - Path to media file
 * @param {number} numChannels - Number of audio channels
 * @param {number} targetSamples - Number of waveform points per channel (default 500)
 * @returns {Promise<string|null>} JSON string of multichannel data { "0": [...], "1": [...] } or null
 */
function generateWaveformData(filePath, numChannels = 2, targetSamples = 500) {
  return new Promise((resolve) => {
    if (!filePath || !fs.existsSync(filePath)) {
      return resolve(null);
    }

    const chunks = [];
    const actualChannels = Math.max(1, Math.min(numChannels, 8)); // Limit to 8 channels max

    // Extract audio as raw PCM (signed 16-bit, preserve channels, 8000Hz for efficiency)
    ffmpeg(filePath)
      .audioFrequency(8000)       // Downsample to 8kHz
      .audioChannels(actualChannels) // Preserve channel count (up to limit)
      .format('s16le')            // Raw signed 16-bit little-endian PCM
      .on('error', (err) => {
        // No audio stream or error - return null
        if (err.message.includes('does not contain any stream') ||
            err.message.includes('Output file is empty') ||
            err.message.includes('no audio')) {
          console.log(`No audio stream in: ${path.basename(filePath)}`);
        } else {
          console.error(`Waveform generation error for ${path.basename(filePath)}:`, err.message);
        }
        resolve(null);
      })
      .on('end', () => {
        try {
          // Combine all chunks into a single buffer
          const buffer = Buffer.concat(chunks);

          if (buffer.length < 4) {
            console.log(`Insufficient audio data in: ${path.basename(filePath)}`);
            return resolve(null);
          }

          // Calculate bytes per sample frame (2 bytes per sample × channels)
          const bytesPerFrame = 2 * actualChannels;
          const totalFrames = Math.floor(buffer.length / bytesPerFrame);

          if (totalFrames === 0) {
            return resolve(null);
          }

          // Initialize channel sample arrays
          const channelSamples = {};
          for (let ch = 0; ch < actualChannels; ch++) {
            channelSamples[ch] = [];
          }

          // Deinterleave samples into separate channels
          for (let frame = 0; frame < totalFrames; frame++) {
            for (let ch = 0; ch < actualChannels; ch++) {
              const offset = frame * bytesPerFrame + ch * 2;
              if (offset + 1 < buffer.length) {
                channelSamples[ch].push(buffer.readInt16LE(offset));
              }
            }
          }

          // Generate waveform for each channel
          const waveformData = {};
          const samplesPerPoint = Math.max(1, Math.floor(totalFrames / targetSamples));

          for (let ch = 0; ch < actualChannels; ch++) {
            const samples = channelSamples[ch];
            const channelWaveform = [];

            for (let i = 0; i < targetSamples && i * samplesPerPoint < samples.length; i++) {
              const startIdx = i * samplesPerPoint;
              const endIdx = Math.min(startIdx + samplesPerPoint, samples.length);

              // Find max absolute amplitude in this chunk (peak detection)
              let maxAmplitude = 0;
              for (let j = startIdx; j < endIdx; j++) {
                const absValue = Math.abs(samples[j]);
                if (absValue > maxAmplitude) {
                  maxAmplitude = absValue;
                }
              }

              // Normalize to 0.0 - 1.0 range (Int16 max is 32767)
              const normalizedValue = Math.min(1.0, maxAmplitude / 32767);
              channelWaveform.push(parseFloat(normalizedValue.toFixed(4)));
            }

            waveformData[ch.toString()] = channelWaveform;
          }

          console.log(`Multichannel waveform generated: ${actualChannels} channels, ${waveformData["0"]?.length || 0} points each for ${path.basename(filePath)}`);
          resolve(JSON.stringify(waveformData));
        } catch (err) {
          console.error(`Waveform processing error:`, err.message);
          resolve(null);
        }
      })
      .pipe()
      .on('data', (chunk) => {
        chunks.push(chunk);
      });
  });
}

/**
 * Generate thumbnail for an image file
 * Creates a smaller version of the image for display in the media pool
 * @param {string} imagePath - Path to image file
 * @param {string} mediaId - Media UUID
 * @returns {Promise<string|null>} Path to generated thumbnail or null if error
 */
function generateImageThumbnail(imagePath, mediaId) {
  return new Promise((resolve) => {
    if (!imagePath || !fs.existsSync(imagePath)) {
      return resolve(null);
    }

    const thumbnailFileName = `${mediaId}.jpg`;
    const thumbnailPath = path.join(mediaThumbnailsPath, thumbnailFileName);

    ffmpeg(imagePath)
      .outputOptions([
        '-vf', 'scale=320:-1',  // Width 320px, height auto-scaled
        '-q:v', '2'             // High quality JPEG
      ])
      .output(thumbnailPath)
      .on('end', () => {
        console.log(`Image thumbnail generated: ${thumbnailFileName}`);
        resolve(thumbnailPath);
      })
      .on('error', (err) => {
        console.error(`Error generating image thumbnail for ${path.basename(imagePath)}:`, err.message);
        resolve(null);
      })
      .run();
  });
}

/**
 * Determine media category from file extension
 * @param {string} filePath - Path to media file
 * @returns {'video'|'audio'|'image'|'unknown'}
 */
function getMediaCategory(filePath) {
  const ext = path.extname(filePath).toLowerCase();

  const videoExtensions = ['.mp4', '.mov', '.mxf', '.avi', '.mkv', '.mts', '.m2ts', '.webm'];
  const audioExtensions = ['.mp3', '.wav', '.aac', '.flac', '.ogg', '.m4a', '.aiff', '.aif'];
  const imageExtensions = ['.jpg', '.jpeg', '.png', '.gif', '.bmp', '.webp', '.tiff', '.tif'];

  if (videoExtensions.includes(ext)) return 'video';
  if (audioExtensions.includes(ext)) return 'audio';
  if (imageExtensions.includes(ext)) return 'image';
  return 'unknown';
}

// =============================================================================
// IPC HANDLERS - PROJECT MANAGEMENT
// =============================================================================

ipcMain.handle('project:create', async (event, data) => {
  const id = uuidv4();
  const timestamp = new Date().toISOString();

  // Copy thumbnail to app data if provided
  let internalImagePath = null;
  if (data.image_path) {
    internalImagePath = copyProjectThumbnail(data.image_path, id);
  }

  const stmt = db.prepare(`
    INSERT INTO projects (
      id, name, client_name, company_name, description,
      default_fps, default_resolution, image_path, status,
      transcripts_folder_path, created_at, modified_at
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  stmt.run(
    id,
    data.name,
    data.client_name || null,
    data.company_name || null,
    data.description || null,
    data.default_fps || 25.0,
    data.default_resolution || '1920x1080',
    internalImagePath,
    'Active',
    data.transcripts_folder_path || null,
    timestamp,
    timestamp
  );

  // Note: Transcript folder path is saved, but watcher is NOT started
  // Watcher will start after the first manual sync

  return { success: true, projectId: id };
});

ipcMain.handle('project:get-all', async () => {
  const projects = db.prepare('SELECT * FROM projects ORDER BY modified_at DESC').all();

  // Add media count to each project
  const countStmt = db.prepare('SELECT COUNT(*) as count FROM media_library WHERE project_id = ?');

  return projects.map(project => ({
    ...project,
    itemCount: countStmt.get(project.id).count
  }));
});

ipcMain.handle('project:get', async (event, projectId) => {
  return db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId);
});

ipcMain.handle('project:update', async (event, projectId, updates) => {
  const timestamp = new Date().toISOString();

  const fields = Object.keys(updates).map(key => `${key} = ?`).join(', ');
  const values = [...Object.values(updates), timestamp, projectId];

  db.prepare(`
    UPDATE projects
    SET ${fields}, modified_at = ?
    WHERE id = ?
  `).run(...values);

  return { success: true };
});

ipcMain.handle('project:delete', async (event, projectId) => {
  // Stop watcher if active
  if (transcriptWatchers.has(projectId)) {
    transcriptWatchers.get(projectId).close();
    transcriptWatchers.delete(projectId);
  }

  // Get project to find thumbnail path
  const project = db.prepare('SELECT image_path FROM projects WHERE id = ?').get(projectId);

  // Delete thumbnail file if exists
  if (project?.image_path && fs.existsSync(project.image_path)) {
    try {
      fs.unlinkSync(project.image_path);
    } catch (error) {
      console.error('Error deleting thumbnail:', error);
    }
  }

  db.prepare('DELETE FROM projects WHERE id = ?').run(projectId);
  return { success: true };
});

ipcMain.handle('project:select-transcripts-folder', async () => {
  const result = await dialog.showOpenDialog({
    properties: ['openDirectory'],
    title: 'Select Transcripts Folder'
  });

  if (result.canceled) return null;
  return result.filePaths[0];
});

ipcMain.handle('project:select-image', async () => {
  const result = await dialog.showOpenDialog({
    properties: ['openFile'],
    filters: [
      { name: 'Images', extensions: ['jpg', 'jpeg', 'png', 'gif', 'bmp'] }
    ],
    title: 'Select Project Image'
  });

  if (result.canceled) return null;
  return result.filePaths[0];
});

// =============================================================================
// IPC HANDLERS - FORENSIC MEDIA INGEST
// =============================================================================

ipcMain.handle('media:import', async (event, projectId, binId = null) => {
  const { canceled, filePaths } = await dialog.showOpenDialog({
    properties: ['openFile', 'multiSelections'],
    filters: [
      { name: 'All Media', extensions: ['mp4', 'mov', 'mxf', 'avi', 'mkv', 'mts', 'm2ts', 'mp3', 'wav', 'aac', 'flac', 'ogg', 'm4a', 'aiff', 'jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp', 'tiff', 'tif'] },
      { name: 'Video Files', extensions: ['mp4', 'mov', 'mxf', 'avi', 'mkv', 'mts', 'm2ts'] },
      { name: 'Audio Files', extensions: ['mp3', 'wav', 'aac', 'flac', 'ogg', 'm4a', 'aiff'] },
      { name: 'Image Files', extensions: ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp', 'tiff', 'tif'] },
      { name: 'All Files', extensions: ['*'] }
    ],
    title: 'Import Media Files'
  });

  if (canceled || !filePaths.length) return { success: false, count: 0 };

  const results = [];
  const backgroundQueue = []; // Queue for background processing

  for (const filePath of filePaths) {
    try {
      const mediaId = uuidv4();
      const fileName = path.basename(filePath);
      const cleanName = path.parse(fileName).name;
      const fileStats = fs.statSync(filePath);
      const mediaCategory = getMediaCategory(filePath);

      // PART A: Execute FFprobe forensic scan for basic metadata (immediate)
      const metadata = await new Promise((resolve, reject) => {
        ffmpeg.ffprobe(filePath, (err, data) => {
          if (err) reject(err);
          else resolve(data);
        });
      });

      // Initialize variables with defaults
      let duration = 0;
      let width = 0;
      let height = 0;
      let fps = 0;
      let startTc = '00:00:00:00';
      let totalFrames = 0;
      let audioChannels = 0;

      const fileSize = fileStats.size;
      const dateCreated = metadata.format.tags?.creation_time ||
                         fileStats.birthtime.toISOString();

      // Extract streams
      const videoStream = metadata.streams.find(s => s.codec_type === 'video');
      const dataStream = metadata.streams.find(s => s.codec_type === 'data');
      const audioStreams = metadata.streams.filter(s => s.codec_type === 'audio');

      // Determine media type label
      let mediaType;
      if (mediaCategory === 'image') {
        mediaType = 'Image';
        width = videoStream?.width || 0;
        height = videoStream?.height || 0;
      } else if (mediaCategory === 'audio') {
        mediaType = 'Audio';
        duration = metadata.format.duration || 0;
        audioChannels = audioStreams.length > 0 ? (audioStreams[0].channels || 2) : 2;
      } else {
        // VIDEO: Full metadata extraction
        mediaType = metadata.format.format_long_name || 'Video';
        duration = metadata.format.duration || 0;
        width = videoStream?.width || 0;
        height = videoStream?.height || 0;
        audioChannels = audioStreams.length > 0 ? (audioStreams[0].channels || 0) : 0;

        // Parse FPS (handle fraction format like "25/1")
        if (videoStream?.r_frame_rate) {
          const [num, den] = videoStream.r_frame_rate.split('/').map(Number);
          fps = den ? (num / den) : num;
        }

        startTc = dataStream?.tags?.timecode ||
                  videoStream?.tags?.timecode ||
                  '00:00:00:00';

        totalFrames = duration * fps;
      }

      // Determine default classification based on media category
      let classification;
      if (mediaCategory === 'video') {
        classification = 'Broll';
      } else if (mediaCategory === 'audio') {
        classification = 'Location Sound';
      } else if (mediaCategory === 'image') {
        classification = 'Image';
      } else {
        classification = 'Other';
      }

      // PART A: Insert into database immediately with pending status
      const stmt = db.prepare(`
        INSERT INTO media_library (
          id, project_id, bin_id, file_name, clean_name, file_path,
          media_type, fps, width, height, duration, file_start_tc,
          total_frames, file_size, date_created, metadata_raw,
          has_transcript, audio_channels, thumbnail_path, waveform_data, processing_status, classification
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      stmt.run(
        mediaId,
        projectId,
        binId,  // Import into current bin (or null for root)
        fileName,
        cleanName,
        filePath,
        mediaType,
        fps,
        width,
        height,
        duration.toString(),
        startTc,
        totalFrames,
        fileSize,
        dateCreated,
        JSON.stringify(metadata),
        0, // has_transcript
        audioChannels,
        null, // thumbnail_path - will be set by background processing
        null, // waveform_data - will be set by background processing
        'pending', // processing_status
        classification
      );

      // Queue for background processing (PART B)
      backgroundQueue.push({
        mediaId,
        filePath,
        mediaCategory,
        audioChannels
      });

      // Get the inserted record to return immediately
      const insertedMedia = db.prepare('SELECT * FROM media_library WHERE id = ?').get(mediaId);
      results.push({ success: true, mediaId, fileName, media: insertedMedia });

      // Note: Transcripts are NOT auto-checked here
      // User must explicitly click "Sync Transcripts" button

    } catch (error) {
      const fileName = path.basename(filePath);
      let errorMessage = error.message;

      // Provide user-friendly error messages for common issues
      if (error.message.includes('moov atom not found')) {
        errorMessage = 'Invalid or corrupted video file (missing metadata)';
      } else if (error.message.includes('Invalid data found')) {
        errorMessage = 'File is corrupted or not a valid video';
      } else if (error.message.includes('No such file')) {
        errorMessage = 'File not found or inaccessible';
      }

      console.error(`Failed to import ${fileName}: ${errorMessage}`);
      results.push({ success: false, fileName, error: errorMessage });
    }
  }

  // Update project modified time
  db.prepare('UPDATE projects SET modified_at = ? WHERE id = ?')
    .run(new Date().toISOString(), projectId);

  // PART B: Trigger background processing for thumbnails and waveforms
  // This runs AFTER returning the response to the renderer
  if (backgroundQueue.length > 0) {
    setImmediate(() => {
      backgroundQueue.forEach(item => {
        processMediaInBackground(item.mediaId, item.filePath, item.mediaCategory, item.audioChannels);
      });
    });
  }

  return { success: true, count: results.length, results };
});

ipcMain.handle('media:get-all', async (event, projectId) => {
  return db.prepare(`
    SELECT m.*, b.name as bin_name, b.colour as bin_colour
    FROM media_library m
    LEFT JOIN bins b ON m.bin_id = b.id
    WHERE m.project_id = ?
    ORDER BY m.date_created DESC
  `).all(projectId);
});

ipcMain.handle('media:get', async (event, mediaId) => {
  return db.prepare('SELECT * FROM media_library WHERE id = ?').get(mediaId);
});

ipcMain.handle('media:delete', async (event, mediaIds) => {
  // Handle single ID or array of IDs
  const ids = Array.isArray(mediaIds) ? mediaIds : [mediaIds];

  const stmt = db.prepare('DELETE FROM media_library WHERE id = ?');

  db.transaction(() => {
    ids.forEach(id => stmt.run(id));
  })();

  return { success: true, count: ids.length };
});

ipcMain.handle('media:clear-all', async (event, projectId) => {
  const result = db.prepare('DELETE FROM media_library WHERE project_id = ?').run(projectId);
  return { success: true, count: result.changes };
});

ipcMain.handle('media:move-to-bin', async (event, mediaId, binId) => {
  db.prepare('UPDATE media_library SET bin_id = ? WHERE id = ?').run(binId, mediaId);
  return { success: true };
});

ipcMain.handle('media:update-classification', async (event, mediaId, classification) => {
  db.prepare('UPDATE media_library SET classification = ? WHERE id = ?').run(classification, mediaId);
  const updatedMedia = db.prepare('SELECT * FROM media_library WHERE id = ?').get(mediaId);
  return { success: true, media: updatedMedia };
});

ipcMain.handle('media:update-shot-type', async (event, mediaId, shotType) => {
  db.prepare('UPDATE media_library SET asset_shot_type = ? WHERE id = ?').run(shotType, mediaId);
  const updatedMedia = db.prepare('SELECT * FROM media_library WHERE id = ?').get(mediaId);
  return { success: true, media: updatedMedia };
});

ipcMain.handle('media:update-keywords', async (event, mediaId, keywords) => {
  // Normalize keywords: split by space, comma, or both, then rejoin with ", "
  let normalizedKeywords = null;
  if (keywords && keywords.trim()) {
    const keywordArray = keywords
      .split(/[\s,]+/)  // Split by spaces and/or commas
      .map(k => k.trim())
      .filter(k => k.length > 0);  // Remove empty strings
    normalizedKeywords = keywordArray.join(', ');
  }
  db.prepare('UPDATE media_library SET asset_keywords = ? WHERE id = ?').run(normalizedKeywords, mediaId);
  const updatedMedia = db.prepare('SELECT * FROM media_library WHERE id = ?').get(mediaId);
  return { success: true, media: updatedMedia };
});

ipcMain.handle('media:get-waveform', async (event, mediaId) => {
  const media = db.prepare('SELECT waveform_data FROM media_library WHERE id = ?').get(mediaId);
  if (!media || !media.waveform_data) {
    return null;
  }
  try {
    return JSON.parse(media.waveform_data);
  } catch {
    return null;
  }
});

ipcMain.handle('media:regenerate-waveform', async (event, mediaId) => {
  const media = db.prepare('SELECT file_path, audio_channels FROM media_library WHERE id = ?').get(mediaId);

  if (!media) {
    return { success: false, error: 'Media not found' };
  }

  if (!media.audio_channels || media.audio_channels === 0) {
    return { success: false, error: 'No audio in file' };
  }

  const waveformData = await generateWaveformData(media.file_path);

  if (!waveformData) {
    return { success: false, error: 'Failed to generate waveform' };
  }

  db.prepare('UPDATE media_library SET waveform_data = ? WHERE id = ?').run(waveformData, mediaId);

  return { success: true, waveformData: JSON.parse(waveformData) };
});

// Search media by file name, keywords, transcript content, and speaker labels
ipcMain.handle('media:search', async (event, projectId, searchTerm, binId = null) => {
  if (!searchTerm || !searchTerm.trim()) {
    return { success: true, matchingIds: [] };
  }

  const searchPattern = `%${searchTerm.trim()}%`;

  // Helper function to get all descendant bin IDs (recursive)
  const getDescendantBinIds = (parentBinId) => {
    const descendants = [];
    const queue = [parentBinId];

    while (queue.length > 0) {
      const currentId = queue.shift();
      descendants.push(currentId);

      const children = db.prepare('SELECT id FROM bins WHERE parent_id = ?').all(currentId);
      children.forEach(child => queue.push(child.id));
    }

    return descendants;
  };

  // Build bin filter
  let binFilter = '';
  let binParams = [];

  if (binId !== null) {
    // Search in specific bin and its children
    const binIds = getDescendantBinIds(binId);
    const placeholders = binIds.map(() => '?').join(',');
    binFilter = `AND m.bin_id IN (${placeholders})`;
    binParams = binIds;
  }
  // If binId is null, search all media in the project (no bin filter)

  // Search in media fields (file_name, clean_name, asset_keywords)
  const mediaMatches = db.prepare(`
    SELECT DISTINCT m.id
    FROM media_library m
    WHERE m.project_id = ?
    AND (
      m.file_name LIKE ?
      OR m.clean_name LIKE ?
      OR m.asset_keywords LIKE ?
    )
    ${binFilter}
  `).all(projectId, searchPattern, searchPattern, searchPattern, ...binParams);

  // Search in transcript segments (segment_text) and speakers
  const transcriptMatches = db.prepare(`
    SELECT DISTINCT m.id
    FROM media_library m
    JOIN transcript_segments ts ON ts.asset_id = m.id
    WHERE m.project_id = ?
    AND (
      ts.segment_text LIKE ?
      OR ts.speaker LIKE ?
    )
    ${binFilter}
  `).all(projectId, searchPattern, searchPattern, ...binParams);

  // Combine unique IDs
  const allMatchIds = new Set([
    ...mediaMatches.map(m => m.id),
    ...transcriptMatches.map(m => m.id)
  ]);

  return { success: true, matchingIds: Array.from(allMatchIds) };
});

// =============================================================================
// IPC HANDLERS - TRANSCRIPT MANAGEMENT
// =============================================================================

ipcMain.handle('transcript:sync', async (event, projectId) => {
  const project = db.prepare('SELECT transcripts_folder_path FROM projects WHERE id = ?').get(projectId);

  if (!project?.transcripts_folder_path) {
    return { success: false, error: 'No transcripts folder configured' };
  }

  if (!fs.existsSync(project.transcripts_folder_path)) {
    return { success: false, error: 'Transcripts folder does not exist' };
  }

  const files = fs.readdirSync(project.transcripts_folder_path)
    .filter(f => f.endsWith('.srtx') && !f.startsWith('.') && !f.startsWith('._'));

  let matched = 0;
  let processed = 0;

  // Process each .srtx file in the folder
  for (const file of files) {
    const cleanMatchName = path.parse(file).name; // Remove .srtx extension

    // Find media asset with matching clean_name
    const asset = db.prepare(`
      SELECT id FROM media_library
      WHERE clean_name = ? AND project_id = ?
    `).get(cleanMatchName, projectId);

    if (asset) {
      matched++;
      try {
        const srtxPath = path.join(project.transcripts_folder_path, file);
        processSrtx(asset.id, srtxPath);
        processed++;
        console.log(`Synced transcript: ${cleanMatchName}.srtx → Asset ${asset.id}`);
      } catch (error) {
        console.error(`Error processing ${file}:`, error);
      }
    } else {
      console.log(`No matching asset found for transcript: ${cleanMatchName}.srtx`);
    }
  }

  // Start auto-watcher after first successful sync
  if (processed > 0 && !transcriptWatchers.has(projectId)) {
    startTranscriptWatcher(projectId, project.transcripts_folder_path);
    console.log(`Auto-watcher activated for project ${projectId}`);
  }

  return {
    success: true,
    totalFiles: files.length,
    matched,
    processed
  };
});

ipcMain.handle('transcript:get-segments', async (event, assetId) => {
  return db.prepare(`
    SELECT * FROM transcript_segments
    WHERE asset_id = ?
    ORDER BY time_in
  `).all(assetId);
});

ipcMain.handle('transcript:get-words', async (event, segmentId) => {
  return db.prepare(`
    SELECT * FROM transcript_words
    WHERE segment_id = ?
    ORDER BY word_map
  `).all(segmentId);
});

ipcMain.handle('transcript:search', async (event, projectId, searchTerm) => {
  return db.prepare(`
    SELECT
      tw.*,
      ts.segment_text,
      ts.speaker,
      m.file_name,
      m.clean_name,
      m.id as asset_id
    FROM transcript_words tw
    JOIN transcript_segments ts ON tw.segment_id = ts.id
    JOIN media_library m ON tw.asset_id = m.id
    WHERE m.project_id = ? AND tw.word LIKE ?
    ORDER BY m.file_name, tw.time_in
    LIMIT 100
  `).all(projectId, `%${searchTerm}%`);
});

// =============================================================================
// IPC HANDLERS - BIN MANAGEMENT
// =============================================================================

ipcMain.handle('bin:create', async (event, projectId, name, parentId = null, colour = 'grey', binType = 'bin') => {
  const id = uuidv4();

  db.prepare(`
    INSERT INTO bins (id, project_id, parent_id, name, colour, bin_type)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(id, projectId, parentId, name, colour, binType);

  return { success: true, binId: id };
});

ipcMain.handle('bin:get-all', async (event, projectId) => {
  return db.prepare(`
    SELECT b.*, COUNT(m.id) as item_count
    FROM bins b
    LEFT JOIN media_library m ON b.id = m.bin_id
    WHERE b.project_id = ?
    GROUP BY b.id
    ORDER BY b.name
  `).all(projectId);
});

ipcMain.handle('bin:delete', async (event, binId, deleteContents = false) => {
  // Check if bin has any media
  const mediaCount = db.prepare('SELECT COUNT(*) as count FROM media_library WHERE bin_id = ?').get(binId);

  if (mediaCount.count > 0 && deleteContents) {
    // Delete all media in this bin
    db.prepare('DELETE FROM media_library WHERE bin_id = ?').run(binId);
  } else if (mediaCount.count > 0) {
    // Move media to root (bin_id = NULL)
    db.prepare('UPDATE media_library SET bin_id = NULL WHERE bin_id = ?').run(binId);
  }

  // Delete the bin (this will also cascade delete child bins)
  db.prepare('DELETE FROM bins WHERE id = ?').run(binId);

  return { success: true, mediaCount: mediaCount.count };
});

ipcMain.handle('bin:rename', async (event, binId, newName) => {
  db.prepare('UPDATE bins SET name = ? WHERE id = ?').run(newName, binId);
  return { success: true };
});

// =============================================================================
// AUTO-WATCHER: Transcripts Folder Monitoring
// =============================================================================

function startTranscriptWatcher(projectId, folderPath) {
  // Close existing watcher if any
  if (transcriptWatchers.has(projectId)) {
    transcriptWatchers.get(projectId).close();
  }

  if (!fs.existsSync(folderPath)) {
    console.log(`Transcript folder does not exist: ${folderPath}`);
    return;
  }

  const watcher = chokidar.watch(folderPath, {
    ignored: /(^|[\/\\])\../, // ignore dotfiles
    persistent: true,
    ignoreInitial: true
  });

  watcher.on('add', (filePath) => {
    const fileName = path.basename(filePath);

    // Ignore hidden files and macOS resource forks
    if (fileName.startsWith('.') || fileName.startsWith('._')) {
      return;
    }

    if (path.extname(filePath) === '.srtx') {
      const cleanName = path.parse(filePath).name;

      const asset = db.prepare(`
        SELECT id FROM media_library
        WHERE clean_name = ? AND project_id = ?
      `).get(cleanName, projectId);

      if (asset) {
        console.log(`New transcript detected: ${fileName}`);
        processSrtx(asset.id, filePath);

        // Notify renderer if window exists
        if (mainWindow) {
          mainWindow.webContents.send('transcript:auto-synced', {
            assetId: asset.id,
            fileName: fileName
          });
        }
      }
    }
  });

  transcriptWatchers.set(projectId, watcher);
  console.log(`Started watching: ${folderPath}`);
}

// Resume watchers for projects that have already synced transcripts
app.whenReady().then(() => {
  const projects = db.prepare('SELECT id, transcripts_folder_path FROM projects').all();

  projects.forEach(project => {
    if (project.transcripts_folder_path) {
      // Check if this project has any transcripts already synced
      const hasTranscripts = db.prepare(`
        SELECT COUNT(*) as count FROM media_library
        WHERE project_id = ? AND has_transcript = 1
      `).get(project.id);

      // Only start watcher if transcripts have been synced before
      if (hasTranscripts.count > 0) {
        startTranscriptWatcher(project.id, project.transcripts_folder_path);
        console.log(`Resumed watcher for project ${project.id}`);
      }
    }
  });
});

// =============================================================================
// UTILITY HANDLERS
// =============================================================================

ipcMain.handle('db:get-path', async () => {
  return dbPath;
});

ipcMain.handle('app:get-version', async () => {
  return app.getVersion();
});

/**
 * Convert local image path to base64 data URL for renderer
 * @param {string} imagePath - Absolute path to image file
 * @returns {string|null} Base64 data URL or null if error
 */
ipcMain.handle('image:get-data-url', async (event, imagePath) => {
  if (!imagePath || !fs.existsSync(imagePath)) {
    return null;
  }

  try {
    const imageBuffer = fs.readFileSync(imagePath);
    const ext = path.extname(imagePath).toLowerCase();

    // Determine MIME type
    const mimeTypes = {
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.png': 'image/png',
      '.gif': 'image/gif',
      '.bmp': 'image/bmp',
      '.webp': 'image/webp'
    };

    const mimeType = mimeTypes[ext] || 'image/jpeg';
    const base64 = imageBuffer.toString('base64');

    return `data:${mimeType};base64,${base64}`;
  } catch (error) {
    console.error('Error reading image:', error);
    return null;
  }
});

console.log('Story Graph Main Process Started');
console.log('Database Location:', dbPath);
