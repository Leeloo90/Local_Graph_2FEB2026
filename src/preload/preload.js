const { contextBridge, ipcRenderer } = require('electron');

/**
 * PRELOAD BRIDGE - Story Graph
 * Secure IPC communication layer between Main Process and Renderer
 * All forensic logic executes in Main, UI simply invokes via window.api
 */

contextBridge.exposeInMainWorld('api', {
  // ==========================================================================
  // PROJECT MANAGEMENT
  // ==========================================================================

  /**
   * Create a new project (Script 02)
   * @param {Object} data - Project data
   * @returns {Promise<{success: boolean, projectId: string}>}
   */
  createProject: (data) => ipcRenderer.invoke('project:create', data),

  /**
   * Get all projects with item counts
   * @returns {Promise<Array>}
   */
  getProjects: () => ipcRenderer.invoke('project:get-all'),

  /**
   * Get a single project by ID
   * @param {string} projectId
   * @returns {Promise<Object>}
   */
  getProject: (projectId) => ipcRenderer.invoke('project:get', projectId),

  /**
   * Update project metadata
   * @param {string} projectId
   * @param {Object} updates - Fields to update
   * @returns {Promise<{success: boolean}>}
   */
  updateProject: (projectId, updates) => ipcRenderer.invoke('project:update', projectId, updates),

  /**
   * Delete a project and all associated data
   * @param {string} projectId
   * @returns {Promise<{success: boolean}>}
   */
  deleteProject: (projectId) => ipcRenderer.invoke('project:delete', projectId),

  /**
   * Open dialog to select transcripts folder
   * @returns {Promise<string|null>}
   */
  selectTranscriptsFolder: () => ipcRenderer.invoke('project:select-transcripts-folder'),

  /**
   * Open dialog to select project image
   * @returns {Promise<string|null>}
   */
  selectProjectImage: () => ipcRenderer.invoke('project:select-image'),

  // ==========================================================================
  // FORENSIC MEDIA INGEST (Script 03)
  // ==========================================================================

  /**
   * Import media files with ffprobe analysis
   * Opens system file picker and runs forensic scan
   * @param {string} projectId
   * @param {string|null} binId - Optional bin ID to import files into
   * @returns {Promise<{success: boolean, count: number, results: Array}>}
   */
  importMedia: (projectId, binId = null) => ipcRenderer.invoke('media:import', projectId, binId),

  /**
   * Get all media for a project
   * @param {string} projectId
   * @returns {Promise<Array>}
   */
  getMediaPool: (projectId) => ipcRenderer.invoke('media:get-all', projectId),

  /**
   * Get single media asset by ID
   * @param {string} mediaId
   * @returns {Promise<Object>}
   */
  getMedia: (mediaId) => ipcRenderer.invoke('media:get', mediaId),

  /**
   * Delete media asset(s)
   * @param {string|string[]} mediaIds - Single ID or array of IDs
   * @returns {Promise<{success: boolean, count: number}>}
   */
  deleteMedia: (mediaIds) => ipcRenderer.invoke('media:delete', mediaIds),

  /**
   * Clear all media for a project
   * @param {string} projectId
   * @returns {Promise<{success: boolean, count: number}>}
   */
  clearAllMedia: (projectId) => ipcRenderer.invoke('media:clear-all', projectId),

  /**
   * Move media to bin
   * @param {string} mediaId
   * @param {string} binId
   * @returns {Promise<{success: boolean}>}
   */
  moveMediaToBin: (mediaId, binId) => ipcRenderer.invoke('media:move-to-bin', mediaId, binId),

  /**
   * Update media classification
   * @param {string} mediaId
   * @param {string} classification - New classification value
   * @returns {Promise<{success: boolean, media: Object}>}
   */
  updateClassification: (mediaId, classification) => ipcRenderer.invoke('media:update-classification', mediaId, classification),

  /**
   * Update media shot type (for video files only)
   * @param {string} mediaId
   * @param {string} shotType - Shot type value (Medium, Close Up, Wide, or null)
   * @returns {Promise<{success: boolean, media: Object}>}
   */
  updateShotType: (mediaId, shotType) => ipcRenderer.invoke('media:update-shot-type', mediaId, shotType),

  /**
   * Update media keywords
   * @param {string} mediaId
   * @param {string} keywords - Keywords string (will be normalized to ", " separator)
   * @returns {Promise<{success: boolean, media: Object}>}
   */
  updateKeywords: (mediaId, keywords) => ipcRenderer.invoke('media:update-keywords', mediaId, keywords),

  /**
   * Search media by file name, keywords, transcript content, and speaker labels
   * @param {string} projectId - Project to search in
   * @param {string} searchTerm - Search term
   * @param {string|null} binId - Optional bin ID to limit search scope (includes child bins)
   * @returns {Promise<{success: boolean, matchingIds: string[]}>}
   */
  searchMedia: (projectId, searchTerm, binId = null) => ipcRenderer.invoke('media:search', projectId, searchTerm, binId),

  /**
   * Get waveform data for a media asset
   * @param {string} mediaId
   * @returns {Promise<number[]|null>} Array of normalized amplitude values (0.0-1.0) or null
   */
  getWaveformData: (mediaId) => ipcRenderer.invoke('media:get-waveform', mediaId),

  /**
   * Regenerate waveform data for an existing media asset
   * @param {string} mediaId
   * @returns {Promise<{success: boolean, waveformData?: number[], error?: string}>}
   */
  regenerateWaveform: (mediaId) => ipcRenderer.invoke('media:regenerate-waveform', mediaId),


  /**
   * Get multicam details including all members
   * @param {string} multicamId
   * @returns {Promise<Object|null>}
   */
  getMulticam: (multicamId) => ipcRenderer.invoke('multicam:get', multicamId),

  /**
   * Get multicam by media_library id (for virtual assets)
   * @param {string} mediaId
   * @returns {Promise<Object|null>}
   */
  getMulticamByMedia: (mediaId) => ipcRenderer.invoke('multicam:get-by-media', mediaId),

  /**
   * Check if multicam has complete transcript coverage (all clips have transcripts)
   * @param {string} multicamId
   * @returns {Promise<boolean>}
   */
  checkMulticamTranscriptCoverage: (multicamId) => ipcRenderer.invoke('multicam:check-transcript-coverage', multicamId),

  /**
   * Get combined transcript for multicam
   * @param {string} multicamId
   * @returns {Promise<{success: boolean, hasCoverage: boolean, segments?: Array, words?: Array}>}
   */
  getMulticamTranscript: (multicamId) => ipcRenderer.invoke('multicam:get-transcript', multicamId),

  /**
  /**
   * Listen for transcript updates (for multicam transcript refresh)
   * @param {Function} callback - Receives { projectId: string, processedCount: number }
   */
  onTranscriptsUpdated: (callback) => {
    ipcRenderer.on('transcripts:updated', (event, data) => callback(data));
  },

  /**
   * Remove transcripts updated listener
   */
  removeTranscriptsUpdatedListener: () => {
    ipcRenderer.removeAllListeners('transcripts:updated');
  },

  // ==========================================================================
  // TRANSCRIPT MANAGEMENT (Script 04)
  // ==========================================================================

  /**
   * Sync all transcripts in the watch folder
   * Matches .srtx files to media via clean_name
   * @param {string} projectId
   * @returns {Promise<{success: boolean, totalFiles: number, matched: number, processed: number}>}
   */
  syncTranscripts: (projectId) => ipcRenderer.invoke('transcript:sync', projectId),

  /**
   * Get transcript segments for an asset
   * @param {string} assetId
   * @returns {Promise<Array>}
   */
  getTranscriptSegments: (assetId) => ipcRenderer.invoke('transcript:get-segments', assetId),

  /**
   * Get words for a segment
   * @param {string} segmentId
   * @returns {Promise<Array>}
   */
  getTranscriptWords: (segmentId) => ipcRenderer.invoke('transcript:get-words', segmentId),

  /**
   * Search transcripts for a term
   * @param {string} projectId
   * @param {string} searchTerm
   * @returns {Promise<Array>}
   */
  searchTranscripts: (projectId, searchTerm) => ipcRenderer.invoke('transcript:search', projectId, searchTerm),

  /**
   * Get full transcript with segments and words for editing
   * @param {string} assetId
   * @returns {Promise<Array>} Segments with nested words
   */
  getFullTranscript: (assetId) => ipcRenderer.invoke('transcript:get-full', assetId),

  /**
   * Update a transcript segment (speaker and/or text)
   * @param {string} segmentId
   * @param {Object} updates - { speaker?: string, segment_text?: string }
   * @returns {Promise<{success: boolean, segment: Object}>}
   */
  updateTranscriptSegment: (segmentId, updates) => ipcRenderer.invoke('transcript:update-segment', segmentId, updates),

  /**
   * Update a single word in transcript
   * @param {string} wordId
   * @param {Object} updates - { word?: string, speaker?: string }
   * @returns {Promise<{success: boolean, word: Object}>}
   */
  updateTranscriptWord: (wordId, updates) => ipcRenderer.invoke('transcript:update-word', wordId, updates),

  /**
   * Global speaker rename - replace all instances of a speaker label
   * @param {string} assetId
   * @param {string} oldSpeaker
   * @param {string} newSpeaker
   * @returns {Promise<{success: boolean, segmentsUpdated: number, wordsUpdated: number}>}
   */
  renameSpeakerGlobal: (assetId, oldSpeaker, newSpeaker) =>
    ipcRenderer.invoke('transcript:rename-speaker-global', assetId, oldSpeaker, newSpeaker),

  /**
   * Get all unique speakers for an asset
   * @param {string} assetId
   * @returns {Promise<string[]>}
   */
  getTranscriptSpeakers: (assetId) => ipcRenderer.invoke('transcript:get-speakers', assetId),

  // ==========================================================================
  // BIN MANAGEMENT (Script 05 & 06)
  // ==========================================================================

  /**
   * Create a new bin
   * @param {string} projectId
   * @param {string} name
   * @param {string|null} parentId
   * @param {string} colour
   * @param {string} binType - 'bin' or 'group'
   * @returns {Promise<{success: boolean, binId: string}>}
   */
  createBin: (projectId, name, parentId = null, colour = 'grey', binType = 'bin') =>
    ipcRenderer.invoke('bin:create', projectId, name, parentId, colour, binType),

  /**
   * Create a new group (convenience method)
   * @param {string} projectId
   * @param {string} name
   * @param {string} colour
   * @returns {Promise<{success: boolean, binId: string}>}
   */
  createGroup: (projectId, name, colour = 'blue') =>
    ipcRenderer.invoke('bin:create', projectId, name, null, colour, 'group'),

  /**
   * Get all bins for a project
   * @param {string} projectId
   * @returns {Promise<Array>}
   */
  getBins: (projectId) => ipcRenderer.invoke('bin:get-all', projectId),

  /**
   * Delete a bin
   * @param {string} binId
   * @param {boolean} deleteContents - If true, delete media; if false, move to root
   * @returns {Promise<{success: boolean, mediaCount: number}>}
   */
  deleteBin: (binId, deleteContents = false) => ipcRenderer.invoke('bin:delete', binId, deleteContents),

  /**
   * Rename a bin
   * @param {string} binId
   * @param {string} newName
   * @returns {Promise<{success: boolean}>}
   */
  renameBin: (binId, newName) => ipcRenderer.invoke('bin:rename', binId, newName),

  // ==========================================================================
  // UTILITY
  // ==========================================================================

  /**
   * Get database path
   * @returns {Promise<string>}
   */
  getDbPath: () => ipcRenderer.invoke('db:get-path'),

  /**
   * Get app version
   * @returns {Promise<string>}
   */
  getAppVersion: () => ipcRenderer.invoke('app:get-version'),

  /**
   * Convert local image path to data URL for display
   * @param {string} imagePath - Absolute path to image
   * @returns {Promise<string|null>} Base64 data URL
   */
  getImageDataUrl: (imagePath) => ipcRenderer.invoke('image:get-data-url', imagePath),

  // ==========================================================================
  // EVENT LISTENERS
  // ==========================================================================

  /**
   * Listen for auto-synced transcript events
   * Triggered when chokidar detects a new .srtx file
   * @param {Function} callback
   */
  onTranscriptAutoSynced: (callback) => {
    ipcRenderer.on('transcript:auto-synced', (event, data) => callback(data));
  },

  /**
   * Remove transcript auto-sync listener
   */
  removeTranscriptAutoSyncedListener: () => {
    ipcRenderer.removeAllListeners('transcript:auto-synced');
  },

  /**
   * Listen for media update events (background processing complete)
   * Triggered when thumbnail/waveform generation finishes
   * @param {Function} callback - Receives updated media object
   */
  onMediaUpdated: (callback) => {
    ipcRenderer.on('media:updated', (event, data) => callback(data));
  },

  /**
   * Remove media update listener
   */
  removeMediaUpdatedListener: () => {
    ipcRenderer.removeAllListeners('media:updated');
  },

  /**
   * Listen for background processing status changes
   * @param {Function} callback - Receives { processing: boolean, count: number }
   */
  onBackgroundStatus: (callback) => {
    ipcRenderer.on('background:status', (event, data) => callback(data));
  },

  /**
   * Remove background status listener
   */
  removeBackgroundStatusListener: () => {
    ipcRenderer.removeAllListeners('background:status');
  }
});

console.log('Story Graph Preload Bridge Initialized');
