const { useState, useEffect, useRef } = React;
const { createRoot } = ReactDOM;

// =============================================================================
// MAIN APPLICATION
// =============================================================================

function App() {
  const [currentPage, setCurrentPage] = useState('dashboard'); // 'dashboard' or 'mediapool'
  const [projects, setProjects] = useState([]);
  const [selectedProject, setSelectedProject] = useState(null);
  const [showProjectModal, setShowProjectModal] = useState(false);
  const [showProjectSettings, setShowProjectSettings] = useState(false);
  const [projectToEdit, setProjectToEdit] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [viewMode, setViewMode] = useState('cards'); // 'cards' or 'list'
  const [contextMenu, setContextMenu] = useState(null);

  // Load projects on mount
  useEffect(() => {
    loadProjects();
  }, []);

  const loadProjects = async () => {
    try {
      const data = await window.api.getProjects();
      setProjects(data || []);
    } catch (error) {
      console.error('Error loading projects:', error);
    }
  };

  const handleProjectSelect = (project) => {
    setSelectedProject(project);
    setCurrentPage('mediapool');
  };

  const handleBackToDashboard = () => {
    setCurrentPage('dashboard');
    setSelectedProject(null);
  };

  const handleDeleteProject = async (projectId) => {
    const confirmed = confirm('Are you sure you want to delete this project?\n\nThis will delete all associated media, bins, and transcripts.\n\nThis action cannot be undone.');
    if (!confirmed) return;

    try {
      await window.api.deleteProject(projectId);
      loadProjects();
      if (selectedProject?.id === projectId) {
        handleBackToDashboard();
      }
    } catch (error) {
      console.error('Error deleting project:', error);
      alert('Error deleting project: ' + error.message);
    }
  };

  const handleRenameProject = async (projectId, currentName) => {
    const newName = prompt('Enter new project name:', currentName);
    if (!newName || newName === currentName) return;

    try {
      await window.api.updateProject(projectId, { name: newName });
      loadProjects();
      if (selectedProject?.id === projectId) {
        setSelectedProject({ ...selectedProject, name: newName });
      }
    } catch (error) {
      console.error('Error renaming project:', error);
      alert('Error renaming project: ' + error.message);
    }
  };

  const handleOpenProjectSettings = (project) => {
    setProjectToEdit(project);
    setShowProjectSettings(true);
  };

  const handleCloseProjectSettings = () => {
    setShowProjectSettings(false);
    setProjectToEdit(null);
  };

  // Filter projects based on search
  const filteredProjects = projects.filter(p =>
    p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (p.client_name && p.client_name.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  return (
    <div className="h-screen flex flex-col bg-resolveBg text-resolveText" onClick={() => setContextMenu(null)}>
      {currentPage === 'dashboard' ? (
        <ProjectDashboard
          projects={filteredProjects}
          searchTerm={searchTerm}
          setSearchTerm={setSearchTerm}
          viewMode={viewMode}
          setViewMode={setViewMode}
          onProjectSelect={handleProjectSelect}
          onShowModal={() => setShowProjectModal(true)}
          onRefresh={loadProjects}
          onDeleteProject={handleDeleteProject}
          onRenameProject={handleRenameProject}
          onOpenSettings={handleOpenProjectSettings}
          contextMenu={contextMenu}
          setContextMenu={setContextMenu}
        />
      ) : (
        <MediaPool
          project={selectedProject}
          onBack={handleBackToDashboard}
          contextMenu={contextMenu}
          setContextMenu={setContextMenu}
        />
      )}

      {showProjectModal && (
        <ProjectModal
          onClose={() => setShowProjectModal(false)}
          onCreated={(projectId) => {
            setShowProjectModal(false);
            loadProjects();
          }}
        />
      )}

      {showProjectSettings && projectToEdit && (
        <ProjectSettingsModal
          project={projectToEdit}
          onClose={handleCloseProjectSettings}
          onUpdated={() => {
            handleCloseProjectSettings();
            loadProjects();
            if (selectedProject?.id === projectToEdit.id) {
              window.api.getProject(projectToEdit.id).then(setSelectedProject);
            }
          }}
        />
      )}
    </div>
  );
}

// =============================================================================
// PAGE 1: PROJECT DASHBOARD
// =============================================================================

function ProjectDashboard({ projects, searchTerm, setSearchTerm, viewMode, setViewMode, onProjectSelect, onShowModal, onRefresh, onDeleteProject, onRenameProject, onOpenSettings, contextMenu, setContextMenu }) {
  return (
    <>
      {/* Header */}
      <div className="h-14 bg-resolvePanel border-b border-resolveBorder flex items-center justify-between px-6">
        <div className="flex items-center space-x-4">
          <h1 className="text-lg font-bold text-resolveAccent tracking-wide">STORY GRAPH</h1>
          <span className="text-xs text-resolveTextMuted">Forensic Narrative Engine v4.5</span>
        </div>

        <div className="flex items-center space-x-3">
          {/* Search */}
          <input
            type="text"
            placeholder="Search projects..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-64 px-3 py-1.5 text-sm"
          />

          {/* Refresh */}
          <button
            onClick={onRefresh}
            className="px-3 py-1.5 bg-resolvePanel border border-resolveBorder hover:border-resolveAccent text-sm"
          >
            ↻ Refresh
          </button>

          {/* Add Project */}
          <button
            onClick={onShowModal}
            className="px-4 py-1.5 bg-resolveAccent hover:bg-resolveAccentHover text-resolveBg font-semibold text-sm rounded"
          >
            + ADD NEW PROJECT
          </button>
        </div>
      </div>

      {/* View Toggle */}
      <div className="h-10 bg-resolveBg border-b border-resolveBorder flex items-center justify-between px-6">
        <span className="text-xs text-resolveTextDim">
          {projects.length} {projects.length === 1 ? 'Project' : 'Projects'}
        </span>

        <div className="flex space-x-1">
          <button
            onClick={() => setViewMode('list')}
            className={`px-3 py-1 text-xs ${viewMode === 'list' ? 'bg-resolveAccent text-black' : 'bg-resolvePanel text-resolveTextDim'}`}
          >
            List
          </button>
          <button
            onClick={() => setViewMode('cards')}
            className={`px-3 py-1 text-xs ${viewMode === 'cards' ? 'bg-resolveAccent text-black' : 'bg-resolvePanel text-resolveTextDim'}`}
          >
            Cards
          </button>
        </div>
      </div>

      {/* Content Area */}
      <div className="flex-1 overflow-hidden flex">
        {viewMode === 'list' ? (
          <ProjectListView projects={projects} onProjectSelect={onProjectSelect} onDelete={onDeleteProject} onRename={onRenameProject} onOpenSettings={onOpenSettings} contextMenu={contextMenu} setContextMenu={setContextMenu} />
        ) : (
          <ProjectCardView projects={projects} onProjectSelect={onProjectSelect} onDelete={onDeleteProject} onRename={onRenameProject} onOpenSettings={onOpenSettings} contextMenu={contextMenu} setContextMenu={setContextMenu} />
        )}
      </div>
    </>
  );
}

// Project List View
function ProjectListView({ projects, onProjectSelect, onDelete, onRename, onOpenSettings, contextMenu, setContextMenu }) {
  const handleContextMenu = (e, project) => {
    e.preventDefault();
    e.stopPropagation();
    setContextMenu({
      x: e.clientX,
      y: e.clientY,
      type: 'project',
      data: project
    });
  };

  return (
    <div className="flex-1 overflow-y-auto relative">
      <table className="w-full text-sm">
        <thead className="bg-resolvePanel sticky top-0">
          <tr className="border-b border-resolveBorder">
            <th className="text-left px-6 py-3 text-xs font-semibold text-resolveTextDim">PROJECT NAME</th>
            <th className="text-left px-6 py-3 text-xs font-semibold text-resolveTextDim">CLIENT</th>
            <th className="text-left px-6 py-3 text-xs font-semibold text-resolveTextDim">ITEMS</th>
            <th className="text-left px-6 py-3 text-xs font-semibold text-resolveTextDim">MODIFIED</th>
            <th className="text-left px-6 py-3 text-xs font-semibold text-resolveTextDim">STATUS</th>
          </tr>
        </thead>
        <tbody>
          {projects.map((project) => (
            <tr
              key={project.id}
              onClick={() => onProjectSelect(project)}
              onContextMenu={(e) => handleContextMenu(e, project)}
              className="border-b border-resolveBorder hover:bg-resolvePanel cursor-pointer transition-colors"
            >
              <td className="px-6 py-4 font-medium">{project.name}</td>
              <td className="px-6 py-4 text-resolveTextDim">{project.client_name || '-'}</td>
              <td className="px-6 py-4 text-resolveTextDim">{project.itemCount || 0}</td>
              <td className="px-6 py-4 text-resolveTextDim text-xs">
                {new Date(project.modified_at).toLocaleDateString()}
              </td>
              <td className="px-6 py-4">
                <span className={`px-2 py-1 text-xs rounded ${
                  project.status === 'Active' ? 'bg-resolveSuccess bg-opacity-20 text-resolveSuccess' : 'bg-resolveTextMuted bg-opacity-20 text-resolveTextMuted'
                }`}>
                  {project.status}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {projects.length === 0 && (
        <div className="flex items-center justify-center h-64 text-resolveTextMuted">
          No projects found. Create one to get started.
        </div>
      )}

      {contextMenu && contextMenu.type === 'project' && (
        <ContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          onClose={() => setContextMenu(null)}
          items={[
            { label: 'Rename', onClick: () => { onRename(contextMenu.data.id, contextMenu.data.name); setContextMenu(null); } },
            { label: 'Settings', onClick: () => { onOpenSettings(contextMenu.data); setContextMenu(null); } },
            { label: 'Delete', onClick: () => { onDelete(contextMenu.data.id); setContextMenu(null); }, danger: true }
          ]}
        />
      )}
    </div>
  );
}

// Project Card View
function ProjectCardView({ projects, onProjectSelect, onDelete, onRename, onOpenSettings, contextMenu, setContextMenu }) {
  return (
    <div className="flex-1 overflow-y-auto p-6 relative">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {projects.map((project) => (
          <ProjectCard
            key={project.id}
            project={project}
            onSelect={onProjectSelect}
            setContextMenu={setContextMenu}
          />
        ))}
      </div>

      {projects.length === 0 && (
        <div className="flex items-center justify-center h-64 text-resolveTextMuted">
          No projects found. Create one to get started.
        </div>
      )}

      {contextMenu && contextMenu.type === 'project' && (
        <ContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          onClose={() => setContextMenu(null)}
          items={[
            { label: 'Rename', onClick: () => { onRename(contextMenu.data.id, contextMenu.data.name); setContextMenu(null); } },
            { label: 'Settings', onClick: () => { onOpenSettings(contextMenu.data); setContextMenu(null); } },
            { label: 'Delete', onClick: () => { onDelete(contextMenu.data.id); setContextMenu(null); }, danger: true }
          ]}
        />
      )}
    </div>
  );
}

// Individual Project Card with Image Loading
function ProjectCard({ project, onSelect, setContextMenu }) {
  const [thumbnailUrl, setThumbnailUrl] = useState(null);
  const [imageLoading, setImageLoading] = useState(false);

  useEffect(() => {
    if (project.image_path) {
      loadThumbnail();
    }
  }, [project.image_path]);

  const loadThumbnail = async () => {
    setImageLoading(true);
    try {
      const dataUrl = await window.api.getImageDataUrl(project.image_path);
      setThumbnailUrl(dataUrl);
    } catch (error) {
      console.error('Error loading thumbnail:', error);
    } finally {
      setImageLoading(false);
    }
  };

  const handleContextMenu = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setContextMenu({
      x: e.clientX,
      y: e.clientY,
      type: 'project',
      data: project
    });
  };

  return (
    <div
      onClick={() => onSelect(project)}
      onContextMenu={handleContextMenu}
      className="project-card bg-resolvePanel border border-resolveBorder rounded-lg overflow-hidden cursor-pointer"
    >
      {/* Project Image */}
      <div className="h-40 bg-resolveBg flex items-center justify-center border-b border-resolveBorder">
        {imageLoading ? (
          <div className="text-resolveTextMuted text-sm">Loading...</div>
        ) : thumbnailUrl ? (
          <img src={thumbnailUrl} alt={project.name} className="w-full h-full object-cover" />
        ) : (
          <div className="text-resolveTextMuted text-4xl">📁</div>
        )}
      </div>

      {/* Project Info */}
      <div className="p-4 space-y-2">
        <h3 className="font-semibold text-base truncate">{project.name}</h3>

        {project.client_name && (
          <p className="text-sm text-resolveTextDim truncate">{project.client_name}</p>
        )}

        <div className="flex items-center justify-between text-xs text-resolveTextMuted pt-2">
          <span>{project.itemCount || 0} items</span>
          <span className="flex items-center space-x-1">
            {project.itemCount > 0 && (
              <span className="transcript-dot"></span>
            )}
            <span>{project.status}</span>
          </span>
        </div>

        <div className="text-xxs text-resolveTextMuted">
          Modified: {new Date(project.modified_at).toLocaleDateString()}
        </div>
      </div>
    </div>
  );
}

// =============================================================================
// PAGE 2: MEDIA POOL
// =============================================================================

function MediaPool({ project, onBack, contextMenu, setContextMenu }) {
  const [mediaAssets, setMediaAssets] = useState([]);
  const [selectedAsset, setSelectedAsset] = useState(null);
  const [selectedAssets, setSelectedAssets] = useState(new Set());
  const [transcriptSegments, setTranscriptSegments] = useState([]);
  const [loading, setLoading] = useState(false);
  const [bins, setBins] = useState([]);
  const [showBinModal, setShowBinModal] = useState(false);
  const [currentBin, setCurrentBin] = useState(null);
  const [lastClickedAssetId, setLastClickedAssetId] = useState(null);
  const [backgroundProcessing, setBackgroundProcessing] = useState({ processing: false, count: 0 });
  const [videoPlayback, setVideoPlayback] = useState({ currentTime: 0, duration: 0 });
  const videoRef = useRef(null);
  const [showGroupModal, setShowGroupModal] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState(null); // null = no search, [] = no matches, [...] = matching IDs
  const [multicamData, setMulticamData] = useState(null); // For Inspector multicam view
  const [showTranscriptEditor, setShowTranscriptEditor] = useState(false);

  useEffect(() => {
    if (project) {
      loadMedia();
      loadBins();
    }
  }, [project]);

  // Listen for background processing status updates
  useEffect(() => {
    window.api.onBackgroundStatus((status) => {
      setBackgroundProcessing(status);
    });

    return () => {
      window.api.removeBackgroundStatusListener();
    };
  }, []);

  // Listen for individual media updates from background processing
  useEffect(() => {
    window.api.onMediaUpdated((updatedMedia) => {
      setMediaAssets(prev => prev.map(asset =>
        asset.id === updatedMedia.id ? updatedMedia : asset
      ));

      // Update selected asset if it was the one that got updated
      setSelectedAsset(prev =>
        prev?.id === updatedMedia.id ? updatedMedia : prev
      );
    });

    return () => {
      window.api.removeMediaUpdatedListener();
    };
  }, []);


  // Listen for transcript updates to refresh multicam transcripts
  useEffect(() => {
    window.api.onTranscriptsUpdated(async (data) => {
      console.log('Transcripts updated:', data);
      // If we're viewing a multicam asset, reload its transcript
      if (selectedAsset?.asset_type === 'multicam' && selectedAsset?.multicam_id) {
        const multicam = await window.api.getMulticam(selectedAsset.multicam_id);
        setMulticamData(multicam);
      }
    });

    return () => {
      window.api.removeTranscriptsUpdatedListener();
    };
  }, [selectedAsset]);

  useEffect(() => {
    if (selectedAsset) {
      loadTranscript();
    }
  }, [selectedAsset]);

  // Keyboard shortcut for deleting selected assets
  useEffect(() => {
    const handleKeyDown = (e) => {
      // Check if Delete or Backspace is pressed and there are selected assets
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedAssets.size > 0) {
        // Don't trigger if user is typing in an input field
        if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') {
          return;
        }
        e.preventDefault();
        handleDeleteSelected();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedAssets]);

  const loadMedia = async () => {
    setLoading(true);
    try {
      const data = await window.api.getMediaPool(project.id);
      setMediaAssets(data || []);
    } catch (error) {
      console.error('Error loading media:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadBins = async () => {
    try {
      const data = await window.api.getBins(project.id);
      setBins(data || []);
    } catch (error) {
      console.error('Error loading bins:', error);
    }
  };

  const loadTranscript = async () => {
    if (!selectedAsset || !selectedAsset.has_transcript) {
      setTranscriptSegments([]);
      return;
    }

    try {
      const segments = await window.api.getTranscriptSegments(selectedAsset.id);
      setTranscriptSegments(segments || []);
    } catch (error) {
      console.error('Error loading transcript:', error);
    }
  };

  const handleImport = async () => {
    try {
      // Pass current bin ID so files are imported into the current bin
      const result = await window.api.importMedia(project.id, currentBin?.id || null);
      if (result.success) {
        loadMedia();

        // Show summary with any errors
        const failedFiles = result.results?.filter(r => !r.success) || [];

        if (failedFiles.length > 0) {
          const errorList = failedFiles.map(f => `• ${f.fileName}: ${f.error}`).join('\n');
          alert(`Import complete with errors:\n\n${errorList}\n\nSuccessfully imported ${result.count - failedFiles.length} of ${result.count} files.`);
        }
      }
    } catch (error) {
      console.error('Error importing media:', error);
      alert('Error during import: ' + error.message);
    }
  };

  const handleSyncTranscripts = async () => {
    setLoading(true);
    try {
      const result = await window.api.syncTranscripts(project.id);
      if (result.success) {
        loadMedia();
        alert(`Sync complete!\nTotal files: ${result.totalFiles}\nMatched: ${result.matched}\nProcessed: ${result.processed}`);
      }
    } catch (error) {
      console.error('Error syncing transcripts:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAssetClick = (asset, event) => {
    event.stopPropagation();
    const newSelection = new Set(selectedAssets);

    // Filter media to only include visible items in current bin
    const visibleMedia = currentBin
      ? mediaAssets.filter(a => a.bin_id === currentBin.id)
      : mediaAssets.filter(a => !a.bin_id);

    if (event.shiftKey && lastClickedAssetId) {
      // Shift-click: range selection from last clicked to current
      const lastIndex = visibleMedia.findIndex(a => a.id === lastClickedAssetId);
      const currentIndex = visibleMedia.findIndex(a => a.id === asset.id);

      if (lastIndex !== -1 && currentIndex !== -1) {
        const startIndex = Math.min(lastIndex, currentIndex);
        const endIndex = Math.max(lastIndex, currentIndex);

        // Select all items in the range
        for (let i = startIndex; i <= endIndex; i++) {
          newSelection.add(visibleMedia[i].id);
        }
      }

      // Clear inspector when multiple items are selected
      if (newSelection.size > 1) {
        setSelectedAsset(null);
        setTranscriptSegments([]);
      }
    } else if (event.ctrlKey || event.metaKey) {
      // Ctrl/Cmd-click: toggle item in selection
      if (newSelection.has(asset.id)) {
        newSelection.delete(asset.id);

        // Update inspector based on remaining selection
        if (newSelection.size === 0) {
          setSelectedAsset(null);
          setTranscriptSegments([]);
        } else if (newSelection.size === 1) {
          // Show the remaining item in inspector
          const remainingId = Array.from(newSelection)[0];
          const remainingAsset = mediaAssets.find(a => a.id === remainingId);
          if (remainingAsset) {
            setSelectedAsset(remainingAsset);
          }
        } else {
          // Multiple items, clear inspector
          setSelectedAsset(null);
          setTranscriptSegments([]);
        }
      } else {
        newSelection.add(asset.id);

        // Clear inspector when multiple items are selected
        if (newSelection.size > 1) {
          setSelectedAsset(null);
          setTranscriptSegments([]);
        } else {
          setSelectedAsset(asset);
        }
      }

      // Update anchor for future shift-clicks
      setLastClickedAssetId(asset.id);
    } else {
      // Regular click: select for inspector AND check it
      setSelectedAsset(asset);
      setLastClickedAssetId(asset.id);
      newSelection.clear();
      newSelection.add(asset.id);
    }

    setSelectedAssets(newSelection);
  };

  const toggleAssetSelection = (assetId, event) => {
    event.stopPropagation();
    const newSelection = new Set(selectedAssets);
    if (newSelection.has(assetId)) {
      newSelection.delete(assetId);
    } else {
      newSelection.add(assetId);
    }
    setSelectedAssets(newSelection);
  };

  const handleDeleteSelected = async () => {
    if (selectedAssets.size === 0) return;

    const confirmed = confirm(
      `Are you sure you want to delete ${selectedAssets.size} selected ${selectedAssets.size === 1 ? 'asset' : 'assets'}?\n\nThis action cannot be undone.`
    );

    if (!confirmed) return;

    setLoading(true);
    try {
      const assetIds = Array.from(selectedAssets);
      const result = await window.api.deleteMedia(assetIds);

      if (result.success) {
        setSelectedAssets(new Set());
        setSelectedAsset(null);
        loadMedia();
      }
    } catch (error) {
      console.error('Error deleting media:', error);
      alert('Error deleting media: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateBin = async (binName, parentId = null, colour = 'grey') => {
    try {
      const result = await window.api.createBin(project.id, binName, parentId, colour);
      if (result.success) {
        loadBins();
        setShowBinModal(false);
      }
    } catch (error) {
      console.error('Error creating bin:', error);
      alert('Error creating bin: ' + error.message);
    }
  };

  const handleCreateGroup = async (groupName, colour = 'blue') => {
    try {
      const result = await window.api.createGroup(project.id, groupName, colour);
      if (result.success) {
        loadBins();
        setShowGroupModal(false);
      }
    } catch (error) {
      console.error('Error creating group:', error);
      alert('Error creating group: ' + error.message);
    }
  };

  const handleDeleteBin = async (binId, mediaCount) => {
    if (mediaCount > 0) {
      const choice = confirm(
        `This bin contains ${mediaCount} ${mediaCount === 1 ? 'asset' : 'assets'}.\n\nClick OK to move them to Master.\nClick Cancel to delete them permanently.`
      );

      try {
        await window.api.deleteBin(binId, !choice);
        loadBins();
        loadMedia();
      } catch (error) {
        console.error('Error deleting bin:', error);
        alert('Error deleting bin: ' + error.message);
      }
    } else {
      const confirmed = confirm('Delete this bin?');
      if (!confirmed) return;

      try {
        await window.api.deleteBin(binId, false);
        loadBins();
      } catch (error) {
        console.error('Error deleting bin:', error);
        alert('Error deleting bin: ' + error.message);
      }
    }
  };

  const handleRenameBin = async (binId, currentName) => {
    const newName = prompt('Enter new bin name:', currentName);
    if (!newName || newName === currentName) return;

    try {
      await window.api.renameBin(binId, newName);
      loadBins();
    } catch (error) {
      console.error('Error renaming bin:', error);
      alert('Error renaming bin: ' + error.message);
    }
  };

  const handleMediaContextMenu = (e, asset) => {
    e.preventDefault();
    e.stopPropagation();
    setContextMenu({
      x: e.clientX,
      y: e.clientY,
      type: 'media',
      data: asset
    });
  };

  const handleDeleteMedia = async (mediaId) => {
    const confirmed = confirm('Are you sure you want to delete this media asset?\n\nThis action cannot be undone.');
    if (!confirmed) return;

    setLoading(true);
    try {
      const result = await window.api.deleteMedia(mediaId);
      if (result.success) {
        setSelectedAsset(null);
        loadMedia();
      }
    } catch (error) {
      console.error('Error deleting media:', error);
      alert('Error deleting media: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleMoveToBin = async (mediaId, binId) => {
    try {
      // Check if the asset being moved is part of a multi-selection
      const assetsToMove = selectedAssets.has(mediaId) && selectedAssets.size > 1
        ? Array.from(selectedAssets)
        : [mediaId];

      // Move all selected assets
      for (const id of assetsToMove) {
        await window.api.moveMediaToBin(id, binId);
      }

      // Clear selection and reload
      if (assetsToMove.length > 1) {
        setSelectedAssets(new Set());
      }
      loadMedia();
      setContextMenu(null);
    } catch (error) {
      console.error('Error moving media to bin:', error);
      alert('Error moving media to bin: ' + error.message);
    }
  };

  const handleClassificationChange = async (mediaId, newClassification) => {
    try {
      const result = await window.api.updateClassification(mediaId, newClassification);
      if (result.success) {
        // Update local state
        setMediaAssets(prev => prev.map(asset =>
          asset.id === mediaId ? { ...asset, classification: newClassification } : asset
        ));
        // Update selected asset if it's the one being changed
        setSelectedAsset(prev =>
          prev?.id === mediaId ? { ...prev, classification: newClassification } : prev
        );
      }
    } catch (error) {
      console.error('Error updating classification:', error);
    }
  };

  // Bulk classification change for multi-selection (by media type category)
  const handleBulkClassificationChange = async (mediaType, newClassification) => {
    try {
      // Get all selected assets of this media type category
      const selectedList = Array.from(selectedAssets);
      const assetsToUpdate = mediaAssets.filter(asset => {
        if (!selectedList.includes(asset.id)) return false;
        // Determine category
        if (mediaType === 'video') {
          return asset.media_type !== 'Audio' && asset.media_type !== 'Image';
        } else if (mediaType === 'audio') {
          return asset.media_type === 'Audio';
        } else if (mediaType === 'image') {
          return asset.media_type === 'Image';
        }
        return false;
      });

      // Update all matching assets
      for (const asset of assetsToUpdate) {
        await window.api.updateClassification(asset.id, newClassification);
      }

      // Update local state for all affected assets
      const updatedIds = assetsToUpdate.map(a => a.id);
      setMediaAssets(prev => prev.map(asset =>
        updatedIds.includes(asset.id) ? { ...asset, classification: newClassification } : asset
      ));
    } catch (error) {
      console.error('Error updating bulk classification:', error);
    }
  };

  // Shot type change handler (single asset)
  const handleShotTypeChange = async (mediaId, newShotType) => {
    try {
      const result = await window.api.updateShotType(mediaId, newShotType || null);
      if (result.success) {
        setMediaAssets(prev => prev.map(asset =>
          asset.id === mediaId ? { ...asset, asset_shot_type: newShotType || null } : asset
        ));
        setSelectedAsset(prev =>
          prev?.id === mediaId ? { ...prev, asset_shot_type: newShotType || null } : prev
        );
      }
    } catch (error) {
      console.error('Error updating shot type:', error);
    }
  };

  // Bulk shot type change for multi-selection (video files only)
  const handleBulkShotTypeChange = async (newShotType) => {
    try {
      const selectedList = Array.from(selectedAssets);
      const assetsToUpdate = mediaAssets.filter(asset => {
        if (!selectedList.includes(asset.id)) return false;
        // Only video files (not audio or image)
        return asset.media_type !== 'Audio' && asset.media_type !== 'Image';
      });

      for (const asset of assetsToUpdate) {
        await window.api.updateShotType(asset.id, newShotType || null);
      }

      const updatedIds = assetsToUpdate.map(a => a.id);
      setMediaAssets(prev => prev.map(asset =>
        updatedIds.includes(asset.id) ? { ...asset, asset_shot_type: newShotType || null } : asset
      ));
    } catch (error) {
      console.error('Error updating bulk shot type:', error);
    }
  };

  // Keywords change handler (single asset)
  const handleKeywordsChange = async (mediaId, keywords) => {
    try {
      const result = await window.api.updateKeywords(mediaId, keywords);
      if (result.success) {
        setMediaAssets(prev => prev.map(asset =>
          asset.id === mediaId ? { ...asset, asset_keywords: result.media.asset_keywords } : asset
        ));
        setSelectedAsset(prev =>
          prev?.id === mediaId ? { ...prev, asset_keywords: result.media.asset_keywords } : prev
        );
      }
    } catch (error) {
      console.error('Error updating keywords:', error);
    }
  };

  // Bulk keywords change - appends keywords to all selected assets
  const handleBulkKeywordsChange = async (keywords) => {
    try {
      const selectedList = Array.from(selectedAssets);
      const assetsToUpdate = mediaAssets.filter(asset => selectedList.includes(asset.id));

      for (const asset of assetsToUpdate) {
        // Merge existing keywords with new ones
        const existingKeywords = asset.asset_keywords ? asset.asset_keywords.split(', ') : [];
        const newKeywords = keywords.split(/[\s,]+/).map(k => k.trim()).filter(k => k.length > 0);
        const mergedKeywords = [...new Set([...existingKeywords, ...newKeywords])].join(', ');
        await window.api.updateKeywords(asset.id, mergedKeywords);
      }

      // Reload to get updated data
      loadMedia();
    } catch (error) {
      console.error('Error updating bulk keywords:', error);
    }
  };


  // Search handler with debounce
  const searchTimeoutRef = useRef(null);
  const handleSearch = async (term) => {
    setSearchTerm(term);

    // Clear previous timeout
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }

    // If empty search, clear results
    if (!term.trim()) {
      setSearchResults(null);
      return;
    }

    // Debounce search by 300ms
    searchTimeoutRef.current = setTimeout(async () => {
      try {
        const result = await window.api.searchMedia(project.id, term, currentBin?.id || null);
        if (result.success) {
          setSearchResults(result.matchingIds);
        }
      } catch (error) {
        console.error('Search error:', error);
        setSearchResults([]);
      }
    }, 300);
  };

  // Clear search when changing bins
  useEffect(() => {
    setSearchTerm('');
    setSearchResults(null);
  }, [currentBin]);

  const handleBinContextMenu = (e, bin) => {
    e.preventDefault();
    e.stopPropagation();
    setContextMenu({
      x: e.clientX,
      y: e.clientY,
      type: 'bin',
      data: bin
    });
  };

  // Filter media and bins based on current selection and search
  let filteredMedia;
  if (searchResults !== null) {
    // When searching, show all matching media regardless of bin (search already respects bin context)
    filteredMedia = mediaAssets.filter(asset => searchResults.includes(asset.id));
  } else {
    // Normal filtering by current bin
    filteredMedia = currentBin
      ? mediaAssets.filter(asset => asset.bin_id === currentBin.id)
      : mediaAssets.filter(asset => !asset.bin_id);
  }

  // Child bins for current view (includes both bins and groups)
  // Hide bins when searching
  const childBins = searchResults !== null
    ? []
    : currentBin
      ? bins.filter(bin => bin.parent_id === currentBin.id)
      : bins.filter(bin => !bin.parent_id);

  return (
    <>
      {/* Top Bar */}
      <div className="h-14 bg-resolvePanel border-b border-resolveBorder flex items-center justify-between px-6">
        <div className="flex items-center space-x-4">
          <button
            onClick={onBack}
            className="px-3 py-1.5 bg-resolveBg border border-resolveBorder hover:border-resolveAccent text-sm"
          >
            ← Back
          </button>
          <h2 className="text-lg font-bold text-resolveAccent">{project.name}</h2>
          <span className="text-xs text-resolveTextMuted">Media Pool</span>
        </div>

        <div className="flex items-center space-x-3">
          {/* Background Processing Indicator */}
          {backgroundProcessing.processing && (
            <div className="flex items-center space-x-2 text-sm text-resolveTextDim">
              <div className="w-4 h-4 border-2 border-resolveAccent border-t-transparent rounded-full animate-spin"></div>
              <span>Processing {backgroundProcessing.count} {backgroundProcessing.count === 1 ? 'item' : 'items'}...</span>
            </div>
          )}
          {selectedAssets.size > 0 && (
            <span className="text-sm text-resolveTextDim">
              {selectedAssets.size} selected
            </span>
          )}
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Bins Panel */}
        <BinsPanel
          bins={bins}
          currentBin={currentBin}
          onSelectBin={setCurrentBin}
          onDeleteBin={handleDeleteBin}
          onRenameBin={handleRenameBin}
          onMoveToBin={handleMoveToBin}
          onCreateBin={() => setShowBinModal(true)}
          searchTerm={searchTerm}
          onSearch={handleSearch}
          searchResultCount={searchResults !== null ? filteredMedia.length : null}
        />

        {/* Media Grid */}
        <div className="flex-1 bg-resolveBg overflow-hidden flex flex-col relative">
          {/* Breadcrumb Navigation */}
          <div className="h-10 bg-resolvePanel border-b border-resolveBorder flex items-center justify-between px-4 text-sm flex-shrink-0">
            <div className="flex items-center space-x-2">
              <button
                onClick={() => setCurrentBin(null)}
                className={`hover:text-resolveAccent transition-colors ${!currentBin ? 'text-resolveAccent font-semibold' : 'text-resolveTextDim'}`}
              >
                Master
              </button>
              {currentBin && (
                <>
                  <span className="text-resolveTextMuted">/</span>
                  <span className="text-resolveAccent font-semibold">{currentBin.name}</span>
                </>
              )}
            </div>
            <div className="flex items-center space-x-2">
              {/* Import Media Button */}
              <button
                onClick={handleImport}
                className="w-7 h-7 flex items-center justify-center bg-resolvePanel border border-resolveBorder hover:border-resolveAccent hover:text-resolveAccent rounded text-lg leading-none transition-colors group relative"
                title="Import Media"
              >
                +
                <span className="absolute right-0 top-full mt-1 px-2 py-1 bg-resolveBg border border-resolveBorder rounded text-xs whitespace-nowrap opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity z-50">
                  Import Media
                </span>
              </button>
              {/* Sync Transcripts Button */}
              <button
                onClick={handleSyncTranscripts}
                disabled={loading}
                className="w-7 h-7 flex items-center justify-center bg-resolvePanel border border-resolveBorder hover:border-resolveAccent hover:text-resolveAccent rounded transition-colors group relative disabled:opacity-50"
                title="Sync Transcripts"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                <span className="absolute right-0 top-full mt-1 px-2 py-1 bg-resolveBg border border-resolveBorder rounded text-xs whitespace-nowrap opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity z-50">
                  {loading ? 'Syncing...' : 'Sync Transcripts'}
                </span>
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4">
            {filteredMedia.length === 0 && childBins.length === 0 && !loading ? (
              <div className="flex items-center justify-center h-64 text-resolveTextMuted">
                No media imported yet. Click "Import Media" to get started.
              </div>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
                {/* Child Bins */}
                {childBins.map((bin) => (
                  <BinItem
                    key={bin.id}
                    bin={bin}
                    onNavigate={() => setCurrentBin(bin)}
                    onContextMenu={(e) => handleBinContextMenu(e, bin)}
                    onDrop={handleMoveToBin}
                  />
                ))}

                {/* Media Assets */}
                {filteredMedia.map((asset) => (
                  <MediaItem
                    key={asset.id}
                    asset={asset}
                    isSelected={selectedAsset?.id === asset.id}
                    isChecked={selectedAssets.has(asset.id)}
                    onSelect={(e) => handleAssetClick(asset, e)}
                    onToggleSelect={(e) => toggleAssetSelection(asset.id, e)}
                    onContextMenu={(e) => handleMediaContextMenu(e, asset)}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Context Menu for Media */}
          {contextMenu && contextMenu.type === 'media' && (
            <ContextMenu
              x={contextMenu.x}
              y={contextMenu.y}
              onClose={() => setContextMenu(null)}
              items={[
                {
                  label: 'Move to Bin',
                  submenu: [
                    { label: 'Master', onClick: () => handleMoveToBin(contextMenu.data.id, null) },
                    ...bins.map(bin => ({
                      label: bin.name,
                      onClick: () => handleMoveToBin(contextMenu.data.id, bin.id)
                    }))
                  ]
                },
                {
                  label: selectedAssets.size > 1 && selectedAssets.has(contextMenu.data.id)
                    ? `Delete ${selectedAssets.size} Selected`
                    : 'Delete',
                  onClick: () => {
                    if (selectedAssets.size > 1 && selectedAssets.has(contextMenu.data.id)) {
                      handleDeleteSelected();
                    } else {
                      handleDeleteMedia(contextMenu.data.id);
                    }
                    setContextMenu(null);
                  },
                  danger: true
                }
              ]}
            />
          )}

          {/* Context Menu for Bins in Grid */}
          {contextMenu && contextMenu.type === 'bin' && (
            <ContextMenu
              x={contextMenu.x}
              y={contextMenu.y}
              onClose={() => setContextMenu(null)}
              items={[
                { label: 'Open', onClick: () => { setCurrentBin(contextMenu.data); setContextMenu(null); } },
                { label: 'Rename', onClick: () => { handleRenameBin(contextMenu.data.id, contextMenu.data.name); setContextMenu(null); } },
                { label: 'Delete', onClick: () => { handleDeleteBin(contextMenu.data.id, 0); setContextMenu(null); }, danger: true }
              ]}
            />
          )}

        </div>

        {/* Inspector Panel */}
        <div className="w-96 bg-resolvePanel border-l border-resolveBorder flex flex-col">
          <div className="h-12 bg-resolvePanelLight border-b border-resolveBorder flex items-center px-4">
            <h3 className="text-sm font-semibold text-resolveTextDim uppercase">Inspector</h3>
          </div>

          {/* Multi-Selection View */}
          {selectedAssets.size > 1 ? (
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {(() => {
                // Calculate selection stats
                const selectedList = Array.from(selectedAssets);
                const selectedMedia = mediaAssets.filter(a => selectedList.includes(a.id));
                const totalSize = selectedMedia.reduce((sum, a) => sum + (a.file_size || 0), 0);
                const videoCount = selectedMedia.filter(a => a.media_type !== 'Audio' && a.media_type !== 'Image').length;
                const audioCount = selectedMedia.filter(a => a.media_type === 'Audio').length;
                const imageCount = selectedMedia.filter(a => a.media_type === 'Image').length;

                return (
                  <>
                    {/* Selection Summary */}
                    <div>
                      <h4 className="text-xs font-semibold text-resolveAccent uppercase mb-2">Selection Summary</h4>
                      <div className="bg-resolveBg rounded p-3 space-y-2">
                        <div className="flex justify-between text-sm">
                          <span className="text-resolveTextDim">Selected Assets</span>
                          <span className="text-resolveText font-semibold">{selectedAssets.size}</span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span className="text-resolveTextDim">Total Size</span>
                          <span className="text-resolveText">{formatFileSize(totalSize)}</span>
                        </div>
                        <div className="border-t border-resolveBorder my-2"></div>
                        <div className="space-y-1 text-xs">
                          {videoCount > 0 && (
                            <div className="flex justify-between">
                              <span className="text-resolveTextDim">Video Files</span>
                              <span className="text-resolveText">{videoCount}</span>
                            </div>
                          )}
                          {audioCount > 0 && (
                            <div className="flex justify-between">
                              <span className="text-resolveTextDim">Audio Files</span>
                              <span className="text-resolveText">{audioCount}</span>
                            </div>
                          )}
                          {imageCount > 0 && (
                            <div className="flex justify-between">
                              <span className="text-resolveTextDim">Image Files</span>
                              <span className="text-resolveText">{imageCount}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Classification by Type */}
                    <div>
                      <h4 className="text-xs font-semibold text-resolveAccent uppercase mb-2">Classification</h4>
                      <div className="space-y-3">
                        {/* Video Classification */}
                        {videoCount > 0 && (
                          <div>
                            <label className="text-xs text-resolveTextDim mb-1 block">Video ({videoCount})</label>
                            <select
                              onChange={(e) => handleBulkClassificationChange('video', e.target.value)}
                              className="w-full bg-resolveBg border border-resolveBorder rounded px-3 py-2 text-sm text-resolveText focus:border-resolveAccent focus:outline-none"
                              defaultValue=""
                            >
                              <option value="" disabled>Select classification...</option>
                              <option value="Broll">Broll</option>
                              <option value="Interview">Interview</option>
                              <option value="Animation">Animation</option>
                              <option value="Dialogue">Dialogue</option>
                              <option value="Other">Other</option>
                            </select>
                          </div>
                        )}

                        {/* Audio Classification */}
                        {audioCount > 0 && (
                          <div>
                            <label className="text-xs text-resolveTextDim mb-1 block">Audio ({audioCount})</label>
                            <select
                              onChange={(e) => handleBulkClassificationChange('audio', e.target.value)}
                              className="w-full bg-resolveBg border border-resolveBorder rounded px-3 py-2 text-sm text-resolveText focus:border-resolveAccent focus:outline-none"
                              defaultValue=""
                            >
                              <option value="" disabled>Select classification...</option>
                              <option value="Location Sound">Location Sound</option>
                              <option value="Voice Over">Voice Over</option>
                              <option value="Interview">Interview</option>
                              <option value="Dialogue">Dialogue</option>
                              <option value="Music">Music</option>
                              <option value="SFX">SFX</option>
                              <option value="Other">Other</option>
                            </select>
                          </div>
                        )}

                        {/* Image Classification */}
                        {imageCount > 0 && (
                          <div>
                            <label className="text-xs text-resolveTextDim mb-1 block">Image ({imageCount})</label>
                            <select
                              onChange={(e) => handleBulkClassificationChange('image', e.target.value)}
                              className="w-full bg-resolveBg border border-resolveBorder rounded px-3 py-2 text-sm text-resolveText focus:border-resolveAccent focus:outline-none"
                              defaultValue=""
                            >
                              <option value="" disabled>Select classification...</option>
                              <option value="Image">Image</option>
                              <option value="Photo">Photo</option>
                              <option value="Title">Title</option>
                              <option value="Graphic">Graphic</option>
                              <option value="Other">Other</option>
                            </select>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Shot Type - Only show if videos are selected */}
                    {videoCount > 0 && (
                      <div>
                        <h4 className="text-xs font-semibold text-resolveAccent uppercase mb-2">Shot Type</h4>
                        <div>
                          <label className="text-xs text-resolveTextDim mb-1 block">Video ({videoCount})</label>
                          <select
                            onChange={(e) => handleBulkShotTypeChange(e.target.value)}
                            className="w-full bg-resolveBg border border-resolveBorder rounded px-3 py-2 text-sm text-resolveText focus:border-resolveAccent focus:outline-none"
                            defaultValue=""
                          >
                            <option value="" disabled>Select shot type...</option>
                            <option value="Wide">Wide</option>
                            <option value="Medium">Medium</option>
                            <option value="Close Up">Close Up</option>
                          </select>
                        </div>
                      </div>
                    )}

                    {/* Keywords - For all selected assets */}
                    <div>
                      <h4 className="text-xs font-semibold text-resolveAccent uppercase mb-2">Add Keywords</h4>
                      <div className="flex space-x-2">
                        <input
                          type="text"
                          id="bulk-keywords-input"
                          placeholder="Enter keywords to add..."
                          className="flex-1 bg-resolveBg border border-resolveBorder rounded px-3 py-2 text-sm text-resolveText focus:border-resolveAccent focus:outline-none placeholder-resolveTextMuted"
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && e.target.value.trim()) {
                              handleBulkKeywordsChange(e.target.value);
                              e.target.value = '';
                            }
                          }}
                        />
                        <button
                          onClick={() => {
                            const input = document.getElementById('bulk-keywords-input');
                            if (input && input.value.trim()) {
                              handleBulkKeywordsChange(input.value);
                              input.value = '';
                            }
                          }}
                          className="px-3 py-2 bg-resolveAccent text-resolveBg rounded text-sm font-medium hover:bg-opacity-80 transition-colors"
                        >
                          Add
                        </button>
                      </div>
                      <p className="text-xxs text-resolveTextMuted mt-1">Keywords will be added to all {selectedAssets.size} selected assets</p>
                    </div>
                  </>
                );
              })()}
            </div>
          ) : selectedAsset ? (
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {/* Multicam Asset View */}
              {selectedAsset.asset_type === 'multicam' ? (
                <MulticamInspector
                  asset={selectedAsset}
                  onLoadMulticam={async () => {
                    if (selectedAsset.multicam_id) {
                      const data = await window.api.getMulticam(selectedAsset.multicam_id);
                      setMulticamData(data);
                    }
                  }}
                  multicamData={multicamData}
                />
              ) : (
                <>
                  {/* Media Preview - Different display based on type */}
                  {selectedAsset.media_type === 'Image' ? (
                    /* Image Preview */
                    <ImagePreview imagePath={selectedAsset.file_path} thumbnailPath={selectedAsset.thumbnail_path} />
                  ) : selectedAsset.media_type === 'Audio' ? (
                    /* Audio Preview */
                    <AudioPreview
                      audioPath={selectedAsset.file_path}
                      waveformData={selectedAsset.waveform_data ? JSON.parse(selectedAsset.waveform_data) : null}
                    />
                  ) : (
                    /* Video Preview */
                    <VideoPlayer
                      videoPath={selectedAsset.file_path}
                      videoRef={videoRef}
                      onTimeUpdate={(time, dur) => setVideoPlayback({ currentTime: time, duration: dur })}
                    />
                  )}

                  {/* Audio Waveform (for video files with audio) */}
                  {selectedAsset.media_type !== 'Audio' && selectedAsset.media_type !== 'Image' && selectedAsset.audio_channels > 0 && (
                    <div>
                      <h4 className="text-xs font-semibold text-resolveAccent uppercase mb-2">Audio Waveform</h4>
                      <WaveformCanvas
                        data={selectedAsset.waveform_data ? JSON.parse(selectedAsset.waveform_data) : null}
                        color="#06b6d4"
                        height={60}
                        playheadPosition={videoPlayback.duration > 0 ? videoPlayback.currentTime / videoPlayback.duration : 0}
                        onSeek={(pos) => {
                          if (videoRef.current && videoPlayback.duration > 0) {
                            const newTime = pos * videoPlayback.duration;
                            videoRef.current.currentTime = newTime;
                            setVideoPlayback(prev => ({ ...prev, currentTime: newTime }));
                          }
                        }}
                        interactive={true}
                      />
                    </div>
                  )}
                </>
              )}

              {/* File Info - Show for all assets */}
              <div>
                <h4 className="text-xs font-semibold text-resolveAccent uppercase mb-2">File Information</h4>
                <div className="space-y-1.5 text-xs">
                  <InfoRow label="Name" value={selectedAsset.file_name} />
                  <InfoRow label="Path" value={selectedAsset.file_path} className="truncate" />
                  <InfoRow label="Type" value={selectedAsset.media_type} />
                  <InfoRow label="Size" value={formatFileSize(selectedAsset.file_size)} />
                  <InfoRow label="Created" value={new Date(selectedAsset.date_created).toLocaleString()} />
                </div>
              </div>

              {/* Classification */}
              <div>
                <h4 className="text-xs font-semibold text-resolveAccent uppercase mb-2">Classification</h4>
                <select
                  value={selectedAsset.classification || ''}
                  onChange={(e) => handleClassificationChange(selectedAsset.id, e.target.value)}
                  className="w-full bg-resolveBg border border-resolveBorder rounded px-3 py-2 text-sm text-resolveText focus:border-resolveAccent focus:outline-none"
                >
                  {selectedAsset.media_type === 'Audio' ? (
                    <>
                      <option value="Location Sound">Location Sound</option>
                      <option value="Voice Over">Voice Over</option>
                      <option value="Interview">Interview</option>
                      <option value="Dialogue">Dialogue</option>
                      <option value="Music">Music</option>
                      <option value="SFX">SFX</option>
                      <option value="Other">Other</option>
                    </>
                  ) : selectedAsset.media_type === 'Image' ? (
                    <>
                      <option value="Image">Image</option>
                      <option value="Photo">Photo</option>
                      <option value="Title">Title</option>
                      <option value="Graphic">Graphic</option>
                      <option value="Other">Other</option>
                    </>
                  ) : (
                    <>
                      <option value="Broll">Broll</option>
                      <option value="Interview">Interview</option>
                      <option value="Animation">Animation</option>
                      <option value="Dialogue">Dialogue</option>
                      <option value="Other">Other</option>
                    </>
                  )}
                </select>
              </div>

              {/* Shot Type - Video files only */}
              {selectedAsset.media_type !== 'Audio' && selectedAsset.media_type !== 'Image' && (
                <div>
                  <h4 className="text-xs font-semibold text-resolveAccent uppercase mb-2">Shot Type</h4>
                  <select
                    value={selectedAsset.asset_shot_type || ''}
                    onChange={(e) => handleShotTypeChange(selectedAsset.id, e.target.value)}
                    className="w-full bg-resolveBg border border-resolveBorder rounded px-3 py-2 text-sm text-resolveText focus:border-resolveAccent focus:outline-none"
                  >
                    <option value="">Not set</option>
                    <option value="Wide">Wide</option>
                    <option value="Medium">Medium</option>
                    <option value="Close Up">Close Up</option>
                  </select>
                </div>
              )}

              {/* Keywords */}
              <div>
                <h4 className="text-xs font-semibold text-resolveAccent uppercase mb-2">Keywords</h4>
                <input
                  type="text"
                  value={selectedAsset.asset_keywords || ''}
                  onChange={(e) => {
                    // Update local state immediately for responsive UI
                    setSelectedAsset(prev => ({ ...prev, asset_keywords: e.target.value }));
                  }}
                  onBlur={(e) => {
                    // Save on blur
                    handleKeywordsChange(selectedAsset.id, e.target.value);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.target.blur();
                    }
                  }}
                  placeholder="Enter keywords separated by spaces or commas"
                  className="w-full bg-resolveBg border border-resolveBorder rounded px-3 py-2 text-sm text-resolveText focus:border-resolveAccent focus:outline-none placeholder-resolveTextMuted"
                />
                <p className="text-xxs text-resolveTextMuted mt-1">Separate keywords with spaces or commas</p>
              </div>

              {/* Technical Metadata - Conditional based on media type */}
              <div>
                <h4 className="text-xs font-semibold text-resolveAccent uppercase mb-2">Technical Metadata</h4>
                <div className="space-y-1.5 text-xs">
                  {/* Show resolution for video and images */}
                  {(selectedAsset.width > 0 || selectedAsset.height > 0) && (
                    <InfoRow label="Resolution" value={`${selectedAsset.width} × ${selectedAsset.height}`} />
                  )}
                  {/* Show video-specific metadata */}
                  {selectedAsset.media_type !== 'Audio' && selectedAsset.media_type !== 'Image' && (
                    <>
                      <InfoRow label="Frame Rate" value={`${selectedAsset.fps?.toFixed(3)} fps`} />
                      <InfoRow label="Start TC" value={selectedAsset.file_start_tc} />
                      <InfoRow label="Total Frames" value={Math.floor(selectedAsset.total_frames)} />
                    </>
                  )}
                  {/* Show duration for video and audio */}
                  {selectedAsset.media_type !== 'Image' && (
                    <InfoRow label="Duration" value={formatDuration(selectedAsset.duration)} />
                  )}
                  {/* Show audio channels for video and audio */}
                  {selectedAsset.media_type !== 'Image' && (
                    <InfoRow label="Audio Channels" value={selectedAsset.audio_channels || 0} />
                  )}
                </div>
              </div>

              {/* Transcript */}
              {selectedAsset.has_transcript === 1 && (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="text-xs font-semibold text-resolveAccent uppercase">
                      Transcript ({transcriptSegments.length} segments)
                    </h4>
                    <button
                      onClick={() => setShowTranscriptEditor(true)}
                      className="px-2 py-1 bg-resolvePanelLight border border-resolveBorder rounded text-xxs hover:border-resolveAccent transition-colors flex items-center space-x-1"
                    >
                      <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                      </svg>
                      <span>Edit</span>
                    </button>
                  </div>
                  <div className="bg-resolveBg rounded p-3 max-h-96 overflow-y-auto space-y-3">
                    {transcriptSegments.map((segment) => (
                      <div key={segment.id} className="text-xs">
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-semibold text-resolveAccent text-xxs">
                            {segment.speaker}
                          </span>
                          <span className="text-xxs text-resolveTextMuted">
                            {segment.time_in} → {segment.time_out}
                          </span>
                        </div>
                        <p className="text-resolveTextDim leading-relaxed">
                          {segment.segment_text}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {selectedAsset.has_transcript === 0 && (
                <div className="bg-resolveBg rounded p-4 text-center text-xs text-resolveTextMuted">
                  No transcript linked. Ensure a matching .srtx file exists in the transcripts folder.
                </div>
              )}
            </div>
          ) : (
            <div className="flex-1 flex items-center justify-center text-sm text-resolveTextMuted">
              Select a media asset to view details
            </div>
          )}
        </div>
      </div>

      {/* Status Bar */}
      <div className="h-8 bg-black border-t border-resolveBorder flex items-center justify-between px-6 text-xs text-resolveTextMuted">
        <span>Story Graph Forensic Engine</span>
        <span className="text-resolveAccent font-semibold">
          {mediaAssets.length} {mediaAssets.length === 1 ? 'Asset' : 'Assets'} |
          {' '}{mediaAssets.filter(a => a.has_transcript === 1).length} Transcribed
        </span>
      </div>

      {/* Bin Creation Modal */}
      {showBinModal && (
        <BinModal
          onClose={() => setShowBinModal(false)}
          onCreate={handleCreateBin}
          bins={bins}
        />
      )}

      {/* Group Creation Modal */}
      {showGroupModal && (
        <GroupModal
          onClose={() => setShowGroupModal(false)}
          onCreate={handleCreateGroup}
        />
      )}

      {/* Transcript Editor Modal */}
      {showTranscriptEditor && selectedAsset && (
        <TranscriptEditor
          asset={selectedAsset}
          onClose={() => setShowTranscriptEditor(false)}
          onUpdated={() => {
            // Reload transcript segments for inspector
            window.api.getTranscriptSegments(selectedAsset.id).then(setTranscriptSegments);
          }}
        />
      )}
    </>
  );
}

// =============================================================================
// BIN ITEM COMPONENT (for grid view)
// =============================================================================

function BinItem({ bin, onNavigate, onContextMenu, onDrop }) {
  const [isDragOver, setIsDragOver] = useState(false);

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = () => {
    setIsDragOver(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragOver(false);

    const mediaId = e.dataTransfer.getData('mediaId');
    if (mediaId && onDrop) {
      onDrop(mediaId, bin.id);
    }
  };

  return (
    <div
      onDoubleClick={onNavigate}
      onContextMenu={onContextMenu}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`media-item cursor-pointer relative hover:border-resolveAccent transition-all ${
        isDragOver ? 'border-resolveAccent ring-2 ring-resolveAccent bg-resolvePanelLight' : ''
      }`}
    >
      <div
        className="aspect-video bg-resolvePanel flex flex-col items-center justify-center relative"
        onClick={onNavigate}
      >
        <span className="text-5xl mb-2">{bin.bin_type === 'group' ? '📦' : '📁'}</span>
        <span className="text-xs text-resolveTextDim">{bin.bin_type === 'group' ? 'Group' : 'Bin'}</span>
        {isDragOver && (
          <div className="absolute inset-0 bg-resolveAccent bg-opacity-20 flex items-center justify-center">
            <span className="text-xs text-resolveAccent font-semibold">Drop here</span>
          </div>
        )}
      </div>

      <div className="p-2 space-y-1">
        <div className="text-xs font-medium truncate text-resolveAccent" title={bin.name}>
          {bin.name}
        </div>
        <div className="text-xxs text-resolveTextMuted">
          {bin.mediaCount || 0} items
        </div>
      </div>
    </div>
  );
}

// =============================================================================
// MEDIA ITEM COMPONENT
// =============================================================================

function MediaItem({ asset, isSelected, isChecked, onSelect, onToggleSelect, onContextMenu }) {
  const [thumbnailUrl, setThumbnailUrl] = useState(null);
  const [thumbnailLoading, setThumbnailLoading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const isPending = asset.processing_status === 'pending';
  const hasError = asset.processing_status === 'error';

  useEffect(() => {
    if (asset.thumbnail_path) {
      loadThumbnail();
    } else {
      setThumbnailUrl(null);
    }
  }, [asset.thumbnail_path]);

  const loadThumbnail = async () => {
    setThumbnailLoading(true);
    try {
      const dataUrl = await window.api.getImageDataUrl(asset.thumbnail_path);
      setThumbnailUrl(dataUrl);
    } catch (error) {
      console.error('Error loading thumbnail:', error);
    } finally {
      setThumbnailLoading(false);
    }
  };

  const handleDragStart = (e) => {
    e.dataTransfer.setData('mediaId', asset.id);
    e.dataTransfer.effectAllowed = 'move';
    setIsDragging(true);
  };

  const handleDragEnd = () => {
    setIsDragging(false);
  };

  return (
    <div
      draggable
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onContextMenu={onContextMenu}
      className={`media-item cursor-pointer relative ${
        isSelected ? 'border-resolveAccent shadow-lg' : ''
      } ${isChecked ? 'ring-2 ring-resolveAccent' : ''} ${
        isDragging ? 'opacity-50' : ''
      } ${isPending ? 'opacity-60' : ''} ${hasError ? 'border-red-500' : ''}`}
    >
      {/* Selection Checkbox */}
      <div
        className="absolute top-2 left-2 z-10"
        onClick={onToggleSelect}
      >
        <div className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-all ${
          isChecked
            ? 'bg-resolveAccent border-resolveAccent'
            : 'bg-black bg-opacity-50 border-gray-400 hover:border-resolveAccent'
        }`}>
          {isChecked && (
            <svg className="w-3 h-3 text-black" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
            </svg>
          )}
        </div>
      </div>

      {/* Thumbnail */}
      <div
        className="aspect-video bg-black flex items-center justify-center relative overflow-hidden"
        onClick={(e) => onSelect(e)}
      >
        {thumbnailLoading ? (
          <span className="text-resolveTextMuted text-xs">Loading...</span>
        ) : thumbnailUrl ? (
          <img
            src={thumbnailUrl}
            alt={asset.clean_name}
            className={`w-full h-full ${asset.media_type === 'Image' ? 'object-contain' : 'object-cover'}`}
          />
        ) : isPending ? (
          /* Show loading spinner while processing */
          <div className="flex flex-col items-center justify-center space-y-2">
            <div className="w-8 h-8 border-2 border-resolveAccent border-t-transparent rounded-full animate-spin"></div>
            <span className="text-resolveTextMuted text-xxs">Processing...</span>
          </div>
        ) : hasError ? (
          /* Show error indicator */
          <div className="flex flex-col items-center justify-center space-y-1">
            <span className="text-red-500 text-2xl">⚠️</span>
            <span className="text-red-400 text-xxs">Error</span>
          </div>
        ) : (
          /* Show different icons based on media type */
          <span className="text-resolveTextMuted text-3xl">
            {asset.media_type === 'Audio' ? '🎵' : asset.media_type === 'Image' ? '🖼️' : '🎬'}
          </span>
        )}

        {/* Transcript Indicator */}
        {asset.has_transcript === 1 && (
          <div className="absolute top-2 right-2">
            <div className="transcript-dot"></div>
          </div>
        )}

        {/* Duration Badge (only for video/audio) */}
        {asset.media_type !== 'Image' && (
          <div className="absolute bottom-1 right-1 bg-black bg-opacity-80 px-1.5 py-0.5 text-xxs">
            {formatDuration(asset.duration)}
          </div>
        )}

        {/* Media Type Badge */}
        <div className="absolute top-2 right-2 bg-black bg-opacity-70 px-1.5 py-0.5 text-xxs rounded">
          {asset.media_type === 'Audio' ? 'AUDIO' : asset.media_type === 'Image' ? 'IMG' : ''}
        </div>
      </div>

      {/* Info */}
      <div className="p-2 space-y-1">
        <div className="text-xs font-medium truncate" title={asset.clean_name}>
          {asset.clean_name}
        </div>
        <div className="flex items-center justify-between text-xxs text-resolveTextMuted">
          {asset.media_type === 'Audio' ? (
            <>
              <span>{asset.audio_channels || 0} ch</span>
              <span>{formatDuration(asset.duration)}</span>
            </>
          ) : asset.media_type === 'Image' ? (
            <>
              <span>{asset.width}x{asset.height}</span>
              <span></span>
            </>
          ) : (
            <>
              <span>{asset.fps?.toFixed(2)} fps</span>
              <span>{asset.width}x{asset.height}</span>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// =============================================================================
// VIDEO PLAYER COMPONENT
// =============================================================================

function VideoPlayer({ videoPath, onTimeUpdate, videoRef: externalVideoRef }) {
  const internalVideoRef = useRef(null);
  const videoRef = externalVideoRef || internalVideoRef;
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [seeking, setSeeking] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const handleLoadedMetadata = () => {
      setDuration(video.duration);
      if (onTimeUpdate) {
        onTimeUpdate(0, video.duration);
      }
    };

    const handleTimeUpdate = () => {
      if (!seeking) {
        setCurrentTime(video.currentTime);
        if (onTimeUpdate) {
          onTimeUpdate(video.currentTime, video.duration);
        }
      }
    };

    const handleEnded = () => {
      setIsPlaying(false);
    };

    video.addEventListener('loadedmetadata', handleLoadedMetadata);
    video.addEventListener('timeupdate', handleTimeUpdate);
    video.addEventListener('ended', handleEnded);

    return () => {
      video.removeEventListener('loadedmetadata', handleLoadedMetadata);
      video.removeEventListener('timeupdate', handleTimeUpdate);
      video.removeEventListener('ended', handleEnded);
    };
  }, [seeking, onTimeUpdate]);

  const togglePlayPause = () => {
    const video = videoRef.current;
    if (!video) return;

    if (isPlaying) {
      video.pause();
    } else {
      video.play();
    }
    setIsPlaying(!isPlaying);
  };

  const handleScrubberChange = (e) => {
    const video = videoRef.current;
    if (!video) return;

    const newTime = parseFloat(e.target.value);
    setCurrentTime(newTime);
    video.currentTime = newTime;
  };

  const handleScrubberMouseDown = () => {
    setSeeking(true);
  };

  const handleScrubberMouseUp = () => {
    setSeeking(false);
  };

  const formatTimecode = (seconds) => {
    if (isNaN(seconds)) return '00:00:00:00';

    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = Math.floor(seconds % 60);
    const f = Math.floor((seconds % 1) * 25); // Assuming 25fps for frame count

    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}:${String(f).padStart(2, '0')}`;
  };

  return (
    <div className="bg-black rounded">
      {/* Video Display */}
      <div className="aspect-video bg-black flex items-center justify-center relative">
        <video
          ref={videoRef}
          src={`file://${videoPath}`}
          className="w-full h-full object-contain"
          preload="metadata"
        />
      </div>

      {/* Controls */}
      <div className="bg-resolvePanel p-3 space-y-2">
        {/* Scrubber Bar */}
        <div className="relative">
          <input
            type="range"
            min="0"
            max={duration || 0}
            step="0.01"
            value={currentTime}
            onChange={handleScrubberChange}
            onMouseDown={handleScrubberMouseDown}
            onMouseUp={handleScrubberMouseUp}
            className="w-full h-1 bg-resolveTextMuted rounded-lg appearance-none cursor-pointer"
            style={{
              background: `linear-gradient(to right, #06b6d4 0%, #06b6d4 ${(currentTime / duration) * 100}%, #737373 ${(currentTime / duration) * 100}%, #737373 100%)`
            }}
          />
        </div>

        {/* Bottom Controls */}
        <div className="flex items-center justify-between">
          {/* Left: Play/Pause Button */}
          <button
            onClick={togglePlayPause}
            className="w-8 h-8 flex items-center justify-center bg-resolveBg hover:bg-resolveAccent hover:text-black rounded transition-colors"
          >
            {isPlaying ? (
              // Pause Icon
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                <path d="M6 4h4v16H6V4zm8 0h4v16h-4V4z"/>
              </svg>
            ) : (
              // Play Icon
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                <path d="M8 5v14l11-7z"/>
              </svg>
            )}
          </button>

          {/* Right: Timecode Display */}
          <div className="flex items-center space-x-2 text-xs font-mono">
            <span className="text-resolveAccent">{formatTimecode(currentTime)}</span>
            <span className="text-resolveTextMuted">/</span>
            <span className="text-resolveTextDim">{formatTimecode(duration)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

// =============================================================================
// BINS PANEL
// =============================================================================

function BinsPanel({ bins, currentBin, onSelectBin, onDeleteBin, onRenameBin, onMoveToBin, onCreateBin, searchTerm, onSearch, searchResultCount }) {
  const [contextMenu, setContextMenu] = useState(null);
  const [dragOverBin, setDragOverBin] = useState(null);

  const handleBinContextMenu = (e, bin) => {
    e.preventDefault();
    e.stopPropagation();
    setContextMenu({
      x: e.clientX,
      y: e.clientY,
      bin: bin
    });
  };

  const getBinMediaCount = (bin) => {
    // This would need to be calculated from media assets
    return 0;
  };

  const handleDragOver = (e, binId) => {
    e.preventDefault();
    setDragOverBin(binId);
  };

  const handleDragLeave = () => {
    setDragOverBin(null);
  };

  const handleDrop = (e, binId) => {
    e.preventDefault();
    setDragOverBin(null);

    const mediaId = e.dataTransfer.getData('mediaId');
    if (mediaId && onMoveToBin) {
      onMoveToBin(mediaId, binId);
    }
  };

  const renderBin = (bin, level = 0) => {
    const childBins = bins.filter(b => b.parent_id === bin.id);
    const isSelected = currentBin?.id === bin.id;
    const isDragOver = dragOverBin === bin.id;

    return (
      <div key={bin.id}>
        <div
          onClick={() => onSelectBin(bin)}
          onContextMenu={(e) => handleBinContextMenu(e, bin)}
          onDragOver={(e) => handleDragOver(e, bin.id)}
          onDragLeave={handleDragLeave}
          onDrop={(e) => handleDrop(e, bin.id)}
          className={`flex items-center px-3 py-1.5 text-sm cursor-pointer hover:bg-resolvePanelLight ${
            isSelected ? 'bg-resolvePanelLight border-l-2 border-resolveAccent' : ''
          } ${isDragOver ? 'bg-resolveAccent bg-opacity-20' : ''}`}
          style={{ paddingLeft: `${28 + level * 16}px` }}
        >
          <span className="mr-2">{bin.bin_type === 'group' ? '📦' : '📁'}</span>
          <span className="flex-1 truncate">{bin.name}</span>
        </div>
        {childBins.map(child => renderBin(child, level + 1))}
      </div>
    );
  };

  const rootBins = bins.filter(b => !b.parent_id);

  return (
    <div className="w-64 bg-resolvePanel border-r border-resolveBorder flex flex-col relative">
      <div className="h-12 bg-resolvePanelLight border-b border-resolveBorder flex items-center justify-between px-4">
        <h3 className="text-sm font-semibold text-resolveTextDim uppercase">Bins</h3>
        <button
          onClick={onCreateBin}
          className="w-6 h-6 flex items-center justify-center bg-resolvePanel border border-resolveBorder hover:border-resolveAccent hover:text-resolveAccent rounded text-lg leading-none transition-colors group relative"
          title="Create Bin"
        >
          +
          <span className="absolute left-full ml-2 px-2 py-1 bg-resolveBg border border-resolveBorder rounded text-xs whitespace-nowrap opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity z-50">
            Create Bin
          </span>
        </button>
      </div>

      {/* Search Input */}
      <div className="px-3 py-2 border-b border-resolveBorder">
        <div className="relative">
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => onSearch(e.target.value)}
            placeholder="Search files, keywords, transcripts..."
            className="w-full bg-resolveBg border border-resolveBorder rounded pl-8 pr-8 py-1.5 text-sm text-resolveText focus:border-resolveAccent focus:outline-none placeholder-resolveTextMuted"
          />
          <svg
            className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-resolveTextMuted"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          {searchTerm && (
            <button
              onClick={() => onSearch('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 w-4 h-4 text-resolveTextMuted hover:text-resolveText"
            >
              <svg fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>
        {searchResultCount !== null && (
          <div className="mt-1 text-xs text-resolveTextMuted">
            {searchResultCount === 0 ? 'No results found' : `${searchResultCount} result${searchResultCount === 1 ? '' : 's'} found`}
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto">
        {/* Master */}
        <div
          onClick={() => onSelectBin(null)}
          onDragOver={(e) => handleDragOver(e, null)}
          onDragLeave={handleDragLeave}
          onDrop={(e) => handleDrop(e, null)}
          className={`flex items-center px-3 py-1.5 text-sm cursor-pointer hover:bg-resolvePanelLight ${
            !currentBin ? 'bg-resolvePanelLight border-l-2 border-resolveAccent' : ''
          } ${dragOverBin === null ? 'bg-resolveAccent bg-opacity-20' : ''}`}
        >
          <span className="mr-2">📂</span>
          <span className="flex-1">Master</span>
        </div>

        {/* User Bins */}
        {rootBins.map(bin => renderBin(bin))}

        {bins.length === 0 && (
          <div className="p-4 text-center text-xs text-resolveTextMuted">
            No bins created yet
          </div>
        )}
      </div>

      {/* Context Menu */}
      {contextMenu && (
        <ContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          onClose={() => setContextMenu(null)}
          items={[
            { label: 'Rename', onClick: () => { onRenameBin(contextMenu.bin.id, contextMenu.bin.name); setContextMenu(null); } },
            { label: 'Delete', onClick: () => { onDeleteBin(contextMenu.bin.id, getBinMediaCount(contextMenu.bin)); setContextMenu(null); }, danger: true }
          ]}
        />
      )}
    </div>
  );
}

// =============================================================================
// BIN CREATION MODAL
// =============================================================================

function BinModal({ onClose, onCreate, bins }) {
  const [binName, setBinName] = useState('');
  const [parentId, setParentId] = useState(null);
  const [colour, setColour] = useState('grey');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!binName.trim()) {
      alert('Bin name is required');
      return;
    }
    onCreate(binName, parentId, colour);
  };

  return (
    <div className="modal-overlay flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-resolvePanel border border-resolveBorder rounded-lg shadow-2xl w-full max-w-md slide-up" onClick={(e) => e.stopPropagation()}>
        <div className="bg-resolvePanelLight border-b border-resolveBorder px-6 py-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-resolveAccent">Create New Bin</h2>
          <button
            onClick={onClose}
            className="text-resolveTextMuted hover:text-resolveText text-xl leading-none"
          >
            ×
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-resolveTextDim mb-1">
              Bin Name *
            </label>
            <input
              type="text"
              value={binName}
              onChange={(e) => setBinName(e.target.value)}
              className="w-full"
              placeholder="Enter bin name"
              autoFocus
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-resolveTextDim mb-1">
              Parent Bin
            </label>
            <select
              value={parentId || ''}
              onChange={(e) => setParentId(e.target.value || null)}
              className="w-full"
            >
              <option value="">Master</option>
              {bins.map(bin => (
                <option key={bin.id} value={bin.id}>{bin.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-resolveTextDim mb-1">
              Colour
            </label>
            <select
              value={colour}
              onChange={(e) => setColour(e.target.value)}
              className="w-full"
            >
              <option value="grey">Grey</option>
              <option value="blue">Blue</option>
              <option value="green">Green</option>
              <option value="red">Red</option>
              <option value="yellow">Yellow</option>
              <option value="purple">Purple</option>
            </select>
          </div>

          <div className="flex justify-end space-x-3 pt-4 border-t border-resolveBorder">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-resolvePanel border border-resolveBorder hover:border-resolveTextDim text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 bg-resolveAccent hover:bg-resolveAccentHover text-black font-semibold text-sm rounded"
            >
              Create Bin
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// =============================================================================
// GROUP CREATION MODAL
// =============================================================================

function GroupModal({ onClose, onCreate }) {
  const [groupName, setGroupName] = useState('');
  const [colour, setColour] = useState('blue');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!groupName.trim()) {
      alert('Group name is required');
      return;
    }
    onCreate(groupName, colour);
  };

  return (
    <div className="modal-overlay flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-resolvePanel border border-resolveBorder rounded-lg shadow-2xl w-full max-w-md slide-up" onClick={(e) => e.stopPropagation()}>
        <div className="bg-resolvePanelLight border-b border-resolveBorder px-6 py-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-resolveAccent">Create New Group</h2>
          <button
            onClick={onClose}
            className="text-resolveTextMuted hover:text-resolveText text-xl leading-none"
          >
            ×
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-resolveTextDim mb-1">
              Group Name *
            </label>
            <input
              type="text"
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              className="w-full"
              placeholder="Enter group name"
              autoFocus
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-resolveTextDim mb-1">
              Colour
            </label>
            <select
              value={colour}
              onChange={(e) => setColour(e.target.value)}
              className="w-full"
            >
              <option value="blue">Blue</option>
              <option value="green">Green</option>
              <option value="red">Red</option>
              <option value="yellow">Yellow</option>
              <option value="purple">Purple</option>
              <option value="grey">Grey</option>
            </select>
          </div>

          <p className="text-xs text-resolveTextMuted">
            Groups are used to collect clips that will be synced together based on their audio waveforms.
          </p>

          <div className="flex justify-end space-x-3 pt-4 border-t border-resolveBorder">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-resolvePanel border border-resolveBorder hover:border-resolveTextDim text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 bg-resolveAccent hover:bg-resolveAccentHover text-black font-semibold text-sm rounded"
            >
              Create Group
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// =============================================================================
// CONTEXT MENU
// =============================================================================

function ContextMenu({ x, y, items, onClose }) {
  const [submenuOpen, setSubmenuOpen] = useState(null);

  return (
    <div
      className="fixed bg-resolvePanel border border-resolveBorder rounded shadow-2xl py-1 z-50 min-w-40"
      style={{ left: x, top: y }}
      onClick={(e) => e.stopPropagation()}
    >
      {items.map((item, index) => (
        <div key={index} className="relative">
          {/* Divider */}
          {item.divider ? (
            <div className="border-t border-resolveBorder my-1" />
          ) : item.submenu ? (
            <>
              <button
                onMouseEnter={() => setSubmenuOpen(index)}
                className="w-full text-left px-4 py-2 text-sm hover:bg-resolvePanelLight transition-colors text-resolveText flex items-center justify-between"
              >
                {item.label}
                <span className="ml-2">▶</span>
              </button>
              {submenuOpen === index && (
                <div
                  className="absolute left-full top-0 ml-1 bg-resolvePanel border border-resolveBorder rounded shadow-2xl py-1 min-w-40 max-h-64 overflow-y-auto"
                  onMouseLeave={() => setSubmenuOpen(null)}
                >
                  {item.submenu.map((subitem, subindex) => (
                    <button
                      key={subindex}
                      onClick={subitem.onClick}
                      className="w-full text-left px-4 py-2 text-sm hover:bg-resolvePanelLight transition-colors text-resolveText"
                    >
                      {subitem.label}
                    </button>
                  ))}
                </div>
              )}
            </>
          ) : (
            <button
              onClick={item.disabled ? undefined : item.onClick}
              disabled={item.disabled}
              className={`w-full text-left px-4 py-2 text-sm transition-colors ${
                item.disabled
                  ? 'text-resolveTextMuted cursor-not-allowed'
                  : item.danger
                    ? 'text-resolveError hover:text-white hover:bg-resolveError'
                    : 'text-resolveText hover:bg-resolvePanelLight'
              }`}
            >
              {item.label}
            </button>
          )}
        </div>
      ))}
    </div>
  );
}

// =============================================================================
// SYNC PROGRESS MODAL
// =============================================================================

// =============================================================================
// TRANSCRIPT EDITOR MODAL
// =============================================================================

function TranscriptEditor({ asset, onClose, onUpdated }) {
  const [transcript, setTranscript] = useState([]);
  const [speakers, setSpeakers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingWordId, setEditingWordId] = useState(null);
  const [editedWord, setEditedWord] = useState('');
  const [editingSegmentSpeaker, setEditingSegmentSpeaker] = useState(null); // { segmentId, speaker }
  const [editedSpeaker, setEditedSpeaker] = useState('');
  const [globalRenames, setGlobalRenames] = useState({}); // { oldSpeaker: newSpeaker }

  // Load transcript data
  useEffect(() => {
    loadTranscript();
  }, [asset?.id]);

  const loadTranscript = async () => {
    if (!asset?.id) return;
    setLoading(true);
    try {
      const [fullTranscript, speakerList] = await Promise.all([
        window.api.getFullTranscript(asset.id),
        window.api.getTranscriptSpeakers(asset.id)
      ]);
      setTranscript(fullTranscript);
      setSpeakers(speakerList);
      // Initialize global renames with current speaker names
      const renames = {};
      speakerList.forEach(s => { renames[s] = s; });
      setGlobalRenames(renames);
    } catch (error) {
      console.error('Error loading transcript:', error);
    }
    setLoading(false);
  };

  const handleWordClick = (word) => {
    setEditingWordId(word.id);
    setEditedWord(word.word);
  };

  const handleSaveWord = async () => {
    if (!editingWordId) return;
    setSaving(true);
    try {
      // Update the word in the database
      await window.api.updateTranscriptWord(editingWordId, { word: editedWord });

      // Update local state - find the segment and word, update it
      setTranscript(prev => prev.map(seg => {
        const updatedWords = seg.words.map(w =>
          w.id === editingWordId ? { ...w, word: editedWord } : w
        );
        // Rebuild segment_text from words
        const newSegmentText = updatedWords.map(w => w.word).join(' ');
        return {
          ...seg,
          words: updatedWords,
          segment_text: newSegmentText
        };
      }));

      setEditingWordId(null);
    } catch (error) {
      console.error('Error saving word:', error);
    }
    setSaving(false);
  };

  const handleCancelWordEdit = () => {
    setEditingWordId(null);
    setEditedWord('');
  };

  const handleSpeakerClick = (segment) => {
    setEditingSegmentSpeaker({ segmentId: segment.id, speaker: segment.speaker });
    setEditedSpeaker(segment.speaker);
  };

  const handleSaveSpeaker = async () => {
    if (!editingSegmentSpeaker) return;
    setSaving(true);
    try {
      await window.api.updateTranscriptSegment(editingSegmentSpeaker.segmentId, {
        speaker: editedSpeaker
      });
      // Update local state
      setTranscript(prev => prev.map(seg =>
        seg.id === editingSegmentSpeaker.segmentId
          ? { ...seg, speaker: editedSpeaker }
          : seg
      ));
      setEditingSegmentSpeaker(null);
    } catch (error) {
      console.error('Error saving speaker:', error);
    }
    setSaving(false);
  };

  const handleCancelSpeakerEdit = () => {
    setEditingSegmentSpeaker(null);
    setEditedSpeaker('');
  };

  const handleGlobalRenameChange = (oldSpeaker, newValue) => {
    setGlobalRenames(prev => ({ ...prev, [oldSpeaker]: newValue }));
  };

  const handleApplyGlobalRenames = async () => {
    setSaving(true);
    try {
      for (const [oldSpeaker, newSpeaker] of Object.entries(globalRenames)) {
        if (oldSpeaker !== newSpeaker && newSpeaker.trim()) {
          await window.api.renameSpeakerGlobal(asset.id, oldSpeaker, newSpeaker.trim());
        }
      }
      // Reload transcript to reflect changes
      await loadTranscript();
      if (onUpdated) onUpdated();
    } catch (error) {
      console.error('Error applying global renames:', error);
    }
    setSaving(false);
  };

  const hasGlobalChanges = Object.entries(globalRenames).some(([old, newVal]) => old !== newVal && newVal.trim());

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-resolvePanel border border-resolveBorder rounded-lg shadow-2xl w-[800px] max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="h-12 bg-resolvePanelLight border-b border-resolveBorder flex items-center justify-between px-4 flex-shrink-0">
          <h3 className="text-sm font-semibold text-resolveText uppercase tracking-wide">
            Edit Transcript: {asset?.clean_name}
          </h3>
          <button
            onClick={onClose}
            className="text-resolveTextMuted hover:text-resolveText transition-colors"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {loading ? (
          <div className="flex-1 flex items-center justify-center p-8">
            <div className="text-resolveTextMuted">Loading transcript...</div>
          </div>
        ) : (
          <>
            {/* Global Speaker Rename Section */}
            <div className="p-4 bg-resolveBg border-b border-resolveBorder flex-shrink-0">
              <h4 className="text-xs font-semibold text-resolveAccent uppercase mb-3">
                Global Speaker Rename
              </h4>
              <div className="space-y-2">
                {speakers.map(speaker => (
                  <div key={speaker} className="flex items-center space-x-3">
                    <span className="text-xs text-resolveTextMuted w-32 truncate" title={speaker}>
                      {speaker}
                    </span>
                    <span className="text-resolveTextDim">=</span>
                    <input
                      type="text"
                      value={globalRenames[speaker] || speaker}
                      onChange={(e) => handleGlobalRenameChange(speaker, e.target.value)}
                      className="flex-1 bg-resolvePanel border border-resolveBorder rounded px-3 py-1.5 text-xs text-resolveText focus:border-resolveAccent focus:outline-none"
                      placeholder="New speaker name"
                    />
                  </div>
                ))}
              </div>
              {hasGlobalChanges && (
                <button
                  onClick={handleApplyGlobalRenames}
                  disabled={saving}
                  className="mt-3 px-4 py-1.5 bg-resolveAccent text-resolveBg rounded text-xs font-medium hover:bg-opacity-80 disabled:opacity-50 transition-colors"
                >
                  {saving ? 'Applying...' : 'Apply Global Renames'}
                </button>
              )}
            </div>

            {/* Transcript Segments */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              <h4 className="text-xs font-semibold text-resolveAccent uppercase mb-2">
                Transcript Segments ({transcript.length})
              </h4>
              {transcript.map((segment) => (
                <div
                  key={segment.id}
                  className="bg-resolveBg rounded-lg border border-resolveBorder p-3"
                >
                  {/* Speaker Header (editable) */}
                  <div className="flex items-center justify-between mb-2">
                    {editingSegmentSpeaker?.segmentId === segment.id ? (
                      <div className="flex items-center space-x-2 flex-1">
                        <input
                          type="text"
                          value={editedSpeaker}
                          onChange={(e) => setEditedSpeaker(e.target.value)}
                          className="flex-1 bg-resolvePanel border border-resolveAccent rounded px-2 py-1 text-xs text-resolveText focus:border-resolveAccent focus:outline-none"
                          autoFocus
                        />
                        <button
                          onClick={handleCancelSpeakerEdit}
                          className="px-2 py-1 bg-resolvePanelLight border border-resolveBorder rounded text-xxs hover:border-resolveAccent transition-colors"
                        >
                          Cancel
                        </button>
                        <button
                          onClick={handleSaveSpeaker}
                          disabled={saving}
                          className="px-2 py-1 bg-resolveAccent text-resolveBg rounded text-xxs font-medium hover:bg-opacity-80 disabled:opacity-50 transition-colors"
                        >
                          {saving ? 'Saving...' : 'Save'}
                        </button>
                      </div>
                    ) : (
                      <span
                        onClick={() => handleSpeakerClick(segment)}
                        className="font-semibold text-resolveAccent text-xs cursor-pointer hover:underline"
                        title="Click to edit speaker"
                      >
                        {segment.speaker}
                      </span>
                    )}
                    <span className="text-xxs text-resolveTextMuted ml-2">
                      {segment.time_in} → {segment.time_out}
                    </span>
                  </div>

                  {/* Words (individually editable) */}
                  <div className="flex flex-wrap gap-1 text-xs text-resolveTextDim leading-relaxed">
                    {segment.words && segment.words.length > 0 ? (
                      segment.words.map((word) => (
                        editingWordId === word.id ? (
                          <div key={word.id} className="inline-flex items-center space-x-1">
                            <input
                              type="text"
                              value={editedWord}
                              onChange={(e) => setEditedWord(e.target.value)}
                              className="bg-resolvePanel border border-resolveAccent rounded px-1 py-0.5 text-xs text-resolveText focus:outline-none w-24"
                              autoFocus
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') handleSaveWord();
                                if (e.key === 'Escape') handleCancelWordEdit();
                              }}
                            />
                            <button
                              onClick={handleSaveWord}
                              disabled={saving}
                              className="text-green-500 hover:text-green-400"
                              title="Save"
                            >
                              <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                              </svg>
                            </button>
                            <button
                              onClick={handleCancelWordEdit}
                              className="text-resolveError hover:text-red-400"
                              title="Cancel"
                            >
                              <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M6 18L18 6M6 6l12 12" />
                              </svg>
                            </button>
                          </div>
                        ) : (
                          <span
                            key={word.id}
                            onClick={() => handleWordClick(word)}
                            className="cursor-pointer hover:bg-resolveAccent hover:bg-opacity-20 px-1 rounded transition-colors"
                            title="Click to edit word"
                          >
                            {word.word}
                          </span>
                        )
                      ))
                    ) : (
                      <p className="text-resolveTextMuted italic">No words available for this segment</p>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Footer */}
            <div className="p-4 border-t border-resolveBorder flex justify-between items-center flex-shrink-0 bg-resolvePanelLight">
              <p className="text-xxs text-resolveTextMuted">
                Click on a speaker to edit. Click on any word to replace it. Press Enter to save, Esc to cancel.
              </p>
              <button
                onClick={onClose}
                className="px-4 py-2 bg-resolveAccent text-resolveBg rounded text-xs font-medium hover:bg-opacity-80 transition-colors"
              >
                Done
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}


// =============================================================================
// MULTICAM INSPECTOR COMPONENT
// =============================================================================

function MulticamInspector({ asset, multicamData, onLoadMulticam }) {
  const [activeVideoTrack, setActiveVideoTrack] = useState(0);
  const [activeAudioTrack, setActiveAudioTrack] = useState(0);
  const [thumbnails, setThumbnails] = useState({});
  const [isPlaying, setIsPlaying] = useState(false);
  const [combinedTranscript, setCombinedTranscript] = useState(null);
  const [transcriptCoverage, setTranscriptCoverage] = useState(false);
  const [loadingTranscript, setLoadingTranscript] = useState(false);
  const videoRef = useRef(null);

  // Load multicam data when component mounts or asset changes
  useEffect(() => {
    if (asset?.multicam_id && onLoadMulticam) {
      onLoadMulticam();
    }
  }, [asset?.multicam_id]);

  // Load combined transcript when multicam data is available
  useEffect(() => {
    const loadCombinedTranscript = async () => {
      if (!multicamData?.id) return;

      setLoadingTranscript(true);
      try {
        const result = await window.api.getMulticamTranscript(multicamData.id);
        if (result.success && result.hasCoverage) {
          setCombinedTranscript({
            segments: result.segments,
            words: result.words
          });
          setTranscriptCoverage(true);
        } else {
          setCombinedTranscript(null);
          setTranscriptCoverage(false);
        }
      } catch (error) {
        console.error('Error loading combined transcript:', error);
        setCombinedTranscript(null);
        setTranscriptCoverage(false);
      }
      setLoadingTranscript(false);
    };

    loadCombinedTranscript();
  }, [multicamData?.id]);

  // Load thumbnails for members
  useEffect(() => {
    if (multicamData?.members) {
      multicamData.members.forEach(async (member) => {
        if (member.thumbnail_path && !thumbnails[member.media_id]) {
          const url = await window.api.getImageDataUrl(member.thumbnail_path);
          setThumbnails(prev => ({ ...prev, [member.media_id]: url }));
        }
      });
    }
  }, [multicamData?.members]);

  if (!multicamData) {
    return (
      <div className="flex items-center justify-center h-40">
        <div className="text-resolveTextMuted text-sm">Loading multicam data...</div>
      </div>
    );
  }

  // Group members by island
  const islands = {};
  multicamData.members?.forEach(member => {
    const islandId = member.island_id || 0;
    if (!islands[islandId]) islands[islandId] = [];
    islands[islandId].push(member);
  });

  const islandKeys = Object.keys(islands).sort((a, b) => Number(a) - Number(b));

  return (
    <div className="space-y-4">
      {/* Multicam Header */}
      <div className="bg-amber-500 bg-opacity-20 border border-amber-500 rounded-lg p-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-amber-500 rounded flex items-center justify-center">
              <svg className="w-6 h-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 10h16M4 14h16M4 18h16" />
              </svg>
            </div>
            <div>
              <h4 className="text-sm font-semibold text-amber-400">{asset.clean_name}</h4>
              <p className="text-xs text-resolveTextMuted">
                {multicamData.members?.length || 0} clips · {islandKeys.length} island{islandKeys.length !== 1 ? 's' : ''}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Video Preview - Shows active track */}
      {multicamData.members?.[activeVideoTrack] && (
        <div>
          <h4 className="text-xs font-semibold text-resolveAccent uppercase mb-2">
            Preview: {multicamData.members[activeVideoTrack].clean_name}
            {multicamData.members[activeVideoTrack].is_anchor === 1 && (
              <span className="ml-2 bg-amber-500 text-white px-1.5 py-0.5 rounded text-xxs">Anchor</span>
            )}
          </h4>
          <div className="bg-black rounded-lg overflow-hidden relative">
            <video
              ref={videoRef}
              key={multicamData.members[activeVideoTrack].file_path}
              src={`file://${multicamData.members[activeVideoTrack].file_path}`}
              className="w-full aspect-video object-contain"
              controls
              onPlay={() => setIsPlaying(true)}
              onPause={() => setIsPlaying(false)}
            />
            {/* Offset indicator */}
            <div className="absolute bottom-12 left-2 bg-black bg-opacity-75 px-2 py-1 rounded text-xs text-white">
              Offset: {multicamData.members[activeVideoTrack].offset_samples || 0} samples
            </div>
          </div>
          {/* Track switcher */}
          <div className="flex items-center justify-between mt-2">
            <button
              onClick={() => setActiveVideoTrack(Math.max(0, activeVideoTrack - 1))}
              disabled={activeVideoTrack === 0}
              className="px-3 py-1 bg-resolvePanelLight border border-resolveBorder rounded text-xs disabled:opacity-50 hover:border-resolveAccent transition-colors"
            >
              ← Prev Track
            </button>
            <span className="text-xs text-resolveTextMuted">
              Track {activeVideoTrack + 1} of {multicamData.members.length}
            </span>
            <button
              onClick={() => setActiveVideoTrack(Math.min(multicamData.members.length - 1, activeVideoTrack + 1))}
              disabled={activeVideoTrack === multicamData.members.length - 1}
              className="px-3 py-1 bg-resolvePanelLight border border-resolveBorder rounded text-xs disabled:opacity-50 hover:border-resolveAccent transition-colors"
            >
              Next Track →
            </button>
          </div>
        </div>
      )}

      {/* Multi-Angle Timeline */}
      <div>
        <h4 className="text-xs font-semibold text-resolveAccent uppercase mb-2">Multi-Angle Timeline</h4>
        <div className="bg-resolveBg rounded-lg border border-resolveBorder overflow-hidden">
          {/* Timeline Header */}
          <div className="bg-resolvePanelLight px-3 py-2 border-b border-resolveBorder flex items-center justify-between">
            <span className="text-xs text-resolveTextDim">Synced Tracks</span>
            <span className="text-xs text-resolveTextMuted">{multicamData.members?.length} angles</span>
          </div>

          {/* Timeline Tracks */}
          <div className="divide-y divide-resolveBorder max-h-64 overflow-y-auto">
            {multicamData.members?.map((member, index) => (
              <div
                key={member.id}
                className={`flex items-center p-2 hover:bg-resolvePanelLight cursor-pointer transition-colors ${
                  activeVideoTrack === index ? 'bg-resolveAccent bg-opacity-10 border-l-2 border-resolveAccent' : ''
                }`}
                onClick={() => setActiveVideoTrack(index)}
              >
                {/* Thumbnail */}
                <div className="w-16 h-9 bg-black rounded overflow-hidden flex-shrink-0">
                  {thumbnails[member.media_id] ? (
                    <img
                      src={thumbnails[member.media_id]}
                      alt={member.clean_name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-resolveTextMuted">
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                      </svg>
                    </div>
                  )}
                </div>

                {/* Track Info */}
                <div className="flex-1 ml-3 min-w-0">
                  <div className="text-xs font-medium text-resolveText truncate">{member.clean_name}</div>
                  <div className="text-xxs text-resolveTextMuted flex items-center space-x-2">
                    <span>Track {index + 1}</span>
                    {member.is_anchor === 1 && (
                      <span className="bg-amber-500 text-white px-1 rounded text-xxs">Anchor</span>
                    )}
                    <span>Offset: {member.offset_samples || 0}</span>
                  </div>
                </div>

                {/* Track Controls */}
                <div className="flex items-center space-x-2 flex-shrink-0">
                  {/* Video Active Indicator */}
                  <button
                    onClick={(e) => { e.stopPropagation(); setActiveVideoTrack(index); }}
                    className={`w-6 h-6 rounded flex items-center justify-center transition-colors ${
                      activeVideoTrack === index ? 'bg-resolveAccent text-resolveBg' : 'bg-resolvePanelLight text-resolveTextMuted hover:text-resolveText'
                    }`}
                    title="Set as active video"
                  >
                    <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                      <path d="M2 6a2 2 0 012-2h6a2 2 0 012 2v8a2 2 0 01-2 2H4a2 2 0 01-2-2V6zm12.553 1.106A1 1 0 0014 8v4a1 1 0 00.553.894l2 1A1 1 0 0018 13V7a1 1 0 00-1.447-.894l-2 1z" />
                    </svg>
                  </button>

                  {/* Audio Active Indicator */}
                  <button
                    onClick={(e) => { e.stopPropagation(); setActiveAudioTrack(index); }}
                    className={`w-6 h-6 rounded flex items-center justify-center transition-colors ${
                      activeAudioTrack === index ? 'bg-green-500 text-white' : 'bg-resolvePanelLight text-resolveTextMuted hover:text-resolveText'
                    }`}
                    title="Set as primary audio"
                  >
                    <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M9.383 3.076A1 1 0 0110 4v12a1 1 0 01-1.707.707L4.586 13H2a1 1 0 01-1-1V8a1 1 0 011-1h2.586l3.707-3.707a1 1 0 011.09-.217zM14.657 2.929a1 1 0 011.414 0A9.972 9.972 0 0119 10a9.972 9.972 0 01-2.929 7.071 1 1 0 01-1.414-1.414A7.971 7.971 0 0017 10c0-2.21-.894-4.208-2.343-5.657a1 1 0 010-1.414zm-2.829 2.828a1 1 0 011.415 0A5.983 5.983 0 0115 10a5.984 5.984 0 01-1.757 4.243 1 1 0 01-1.415-1.415A3.984 3.984 0 0013 10a3.983 3.983 0 00-1.172-2.828 1 1 0 010-1.415z" clipRule="evenodd" />
                    </svg>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Island Breakdown */}
      {islandKeys.length > 1 && (
        <div>
          <h4 className="text-xs font-semibold text-resolveAccent uppercase mb-2">Sync Islands</h4>
          <div className="space-y-2">
            {islandKeys.map((islandId) => (
              <div key={islandId} className="bg-resolveBg rounded p-2 border border-resolveBorder">
                <div className="text-xs font-medium text-resolveText mb-1">Island {Number(islandId) + 1}</div>
                <div className="text-xxs text-resolveTextMuted">
                  {islands[islandId].length} clip{islands[islandId].length !== 1 ? 's' : ''}: {islands[islandId].map(m => m.clean_name).join(', ')}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Active Selection Info */}
      <div className="bg-resolvePanelLight rounded p-3 border border-resolveBorder">
        <div className="grid grid-cols-2 gap-3 text-xs">
          <div>
            <span className="text-resolveTextDim">Active Video:</span>
            <span className="text-resolveText ml-2">{multicamData.members?.[activeVideoTrack]?.clean_name || 'None'}</span>
          </div>
          <div>
            <span className="text-resolveTextDim">Active Audio:</span>
            <span className="text-resolveText ml-2">{multicamData.members?.[activeAudioTrack]?.clean_name || 'None'}</span>
          </div>
        </div>
      </div>

      {/* Combined Transcript */}
      <div>
        <h4 className="text-xs font-semibold text-resolveAccent uppercase mb-2">
          Combined Transcript
        </h4>
        {loadingTranscript ? (
          <div className="bg-resolveBg rounded p-4 text-center text-xs text-resolveTextMuted">
            Loading transcript...
          </div>
        ) : transcriptCoverage && combinedTranscript ? (
          <div className="bg-resolveBg rounded p-3 max-h-96 overflow-y-auto space-y-3">
            {combinedTranscript.segments.map((segment, idx) => (
              <div key={`${segment.original_segment_id}-${idx}`} className="text-xs">
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center space-x-2">
                    <span className="font-semibold text-resolveAccent text-xxs">
                      {segment.speaker}
                    </span>
                    <span className="text-xxs text-amber-400" title="Source clip">
                      {multicamData.members?.find(m => m.media_id === segment.original_media_id)?.clean_name}
                    </span>
                  </div>
                  <span className="text-xxs text-resolveTextMuted">
                    {segment.time_in} → {segment.time_out}
                    {segment.time_offset !== 0 && (
                      <span className="ml-2 text-amber-400" title="Time offset from sync">
                        (+{segment.time_offset.toFixed(1)}s)
                      </span>
                    )}
                  </span>
                </div>
                <p className="text-resolveTextDim leading-relaxed">
                  {segment.segment_text}
                </p>
              </div>
            ))}
          </div>
        ) : (
          <div className="bg-resolveBg rounded p-4 text-center text-xs text-resolveTextMuted">
            <svg className="w-8 h-8 mx-auto mb-2 text-resolveTextDim" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            <p>No combined transcript available</p>
            <p className="text-xxs mt-1">Ensure all clips in this multicam have matching .srtx transcript files.</p>
          </div>
        )}
      </div>
    </div>
  );
}

// =============================================================================
// PROJECT SETTINGS MODAL
// =============================================================================

function ProjectSettingsModal({ project, onClose, onUpdated }) {
  const [formData, setFormData] = useState({
    name: project.name || '',
    client_name: project.client_name || '',
    company_name: project.company_name || '',
    description: project.description || '',
    default_fps: project.default_fps || 25.0,
    default_resolution: project.default_resolution || '1920x1080',
    transcripts_folder_path: project.transcripts_folder_path || '',
    image_path: project.image_path || '',
    status: project.status || 'Active'
  });
  const [imagePreview, setImagePreview] = useState(null);

  useEffect(() => {
    if (project.image_path) {
      loadImagePreview();
    }
  }, [project.image_path]);

  const loadImagePreview = async () => {
    try {
      const dataUrl = await window.api.getImageDataUrl(project.image_path);
      setImagePreview(dataUrl);
    } catch (error) {
      console.error('Error loading image preview:', error);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.name.trim()) {
      alert('Project name is required');
      return;
    }

    try {
      const updates = {
        name: formData.name,
        client_name: formData.client_name,
        company_name: formData.company_name,
        description: formData.description,
        default_fps: formData.default_fps,
        default_resolution: formData.default_resolution,
        transcripts_folder_path: formData.transcripts_folder_path,
        image_path: formData.image_path,
        status: formData.status
      };

      await window.api.updateProject(project.id, updates);
      onUpdated();
    } catch (error) {
      console.error('Error updating project:', error);
      alert('Error updating project: ' + error.message);
    }
  };

  const selectTranscriptsFolder = async () => {
    const folder = await window.api.selectTranscriptsFolder();
    if (folder) {
      setFormData({ ...formData, transcripts_folder_path: folder });
    }
  };

  const selectImage = async () => {
    const image = await window.api.selectProjectImage();
    if (image) {
      setFormData({ ...formData, image_path: image });
      const dataUrl = await window.api.getImageDataUrl(image);
      setImagePreview(dataUrl);
    }
  };

  return (
    <div className="modal-overlay flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-resolvePanel border border-resolveBorder rounded-lg shadow-2xl w-full max-w-2xl slide-up" onClick={(e) => e.stopPropagation()}>
        <div className="bg-resolvePanelLight border-b border-resolveBorder px-6 py-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-resolveAccent">Project Settings</h2>
          <button
            onClick={onClose}
            className="text-resolveTextMuted hover:text-resolveText text-xl leading-none"
          >
            ×
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-resolveTextDim mb-1">
                Project Name *
              </label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="w-full"
                placeholder="Enter project name"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-resolveTextDim mb-1">
                Status
              </label>
              <select
                value={formData.status}
                onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                className="w-full"
              >
                <option value="Active">Active</option>
                <option value="Archived">Archived</option>
                <option value="Completed">Completed</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-resolveTextDim mb-1">
                Client Name
              </label>
              <input
                type="text"
                value={formData.client_name}
                onChange={(e) => setFormData({ ...formData, client_name: e.target.value })}
                className="w-full"
                placeholder="Client or organization"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-resolveTextDim mb-1">
                Company Name
              </label>
              <input
                type="text"
                value={formData.company_name}
                onChange={(e) => setFormData({ ...formData, company_name: e.target.value })}
                className="w-full"
                placeholder="Production company"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-resolveTextDim mb-1">
              Description
            </label>
            <textarea
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              className="w-full h-20 resize-none"
              placeholder="Project description"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-resolveTextDim mb-1">
                Default FPS
              </label>
              <select
                value={formData.default_fps}
                onChange={(e) => setFormData({ ...formData, default_fps: parseFloat(e.target.value) })}
                className="w-full"
              >
                <option value="23.976">23.976</option>
                <option value="24">24</option>
                <option value="25">25</option>
                <option value="29.97">29.97</option>
                <option value="30">30</option>
                <option value="50">50</option>
                <option value="59.94">59.94</option>
                <option value="60">60</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-resolveTextDim mb-1">
                Default Resolution
              </label>
              <select
                value={formData.default_resolution}
                onChange={(e) => setFormData({ ...formData, default_resolution: e.target.value })}
                className="w-full"
              >
                <option value="1920x1080">1920x1080 (HD)</option>
                <option value="3840x2160">3840x2160 (4K UHD)</option>
                <option value="4096x2160">4096x2160 (4K DCI)</option>
                <option value="1280x720">1280x720 (HD 720p)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-resolveTextDim mb-1">
              Transcripts Folder
            </label>
            <div className="flex space-x-2">
              <input
                type="text"
                value={formData.transcripts_folder_path}
                onChange={(e) => setFormData({ ...formData, transcripts_folder_path: e.target.value })}
                className="flex-1"
                placeholder="/path/to/transcripts"
              />
              <button
                type="button"
                onClick={selectTranscriptsFolder}
                className="px-3 py-1.5 bg-resolvePanel border border-resolveBorder hover:border-resolveAccent text-sm"
              >
                Browse
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-resolveTextDim mb-1">
              Project Image
            </label>
            <div className="flex space-x-2">
              <input
                type="text"
                value={formData.image_path}
                onChange={(e) => setFormData({ ...formData, image_path: e.target.value })}
                className="flex-1"
                placeholder="/path/to/image.jpg"
                readOnly
              />
              <button
                type="button"
                onClick={selectImage}
                className="px-3 py-1.5 bg-resolvePanel border border-resolveBorder hover:border-resolveAccent text-sm"
              >
                Browse
              </button>
            </div>
            {imagePreview && (
              <div className="mt-2 p-2 bg-resolveBg rounded">
                <img
                  src={imagePreview}
                  alt="Preview"
                  className="w-full h-32 object-cover rounded"
                />
              </div>
            )}
          </div>

          <div className="flex justify-end space-x-3 pt-4 border-t border-resolveBorder">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-resolvePanel border border-resolveBorder hover:border-resolveTextDim text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 bg-resolveAccent hover:bg-resolveAccentHover text-black font-semibold text-sm rounded"
            >
              Save Changes
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// =============================================================================
// PROJECT CREATION MODAL
// =============================================================================

function ProjectModal({ onClose, onCreated }) {
  const [formData, setFormData] = useState({
    name: '',
    client_name: '',
    company_name: '',
    description: '',
    default_fps: 25.0,
    default_resolution: '1920x1080',
    transcripts_folder_path: '',
    image_path: ''
  });
  const [imagePreview, setImagePreview] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.name.trim()) {
      alert('Project name is required');
      return;
    }

    try {
      const result = await window.api.createProject(formData);
      if (result.success) {
        onCreated(result.projectId);
      }
    } catch (error) {
      console.error('Error creating project:', error);
      alert('Error creating project: ' + error.message);
    }
  };

  const selectTranscriptsFolder = async () => {
    const folder = await window.api.selectTranscriptsFolder();
    if (folder) {
      setFormData({ ...formData, transcripts_folder_path: folder });
    }
  };

  const selectImage = async () => {
    const image = await window.api.selectProjectImage();
    if (image) {
      setFormData({ ...formData, image_path: image });
      // Load preview
      const dataUrl = await window.api.getImageDataUrl(image);
      setImagePreview(dataUrl);
    }
  };

  return (
    <div className="modal-overlay flex items-center justify-center p-4">
      <div className="bg-resolvePanel border border-resolveBorder rounded-lg shadow-2xl w-full max-w-2xl slide-up">
        {/* Header */}
        <div className="bg-resolvePanelLight border-b border-resolveBorder px-6 py-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-resolveAccent">Create New Project</h2>
          <button
            onClick={onClose}
            className="text-resolveTextMuted hover:text-resolveText text-xl leading-none"
          >
            ×
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-resolveTextDim mb-1">
                Project Name *
              </label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="w-full"
                placeholder="Enter project name"
                autoFocus
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-resolveTextDim mb-1">
                Client Name
              </label>
              <input
                type="text"
                value={formData.client_name}
                onChange={(e) => setFormData({ ...formData, client_name: e.target.value })}
                className="w-full"
                placeholder="Client or organization"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-resolveTextDim mb-1">
              Company Name
            </label>
            <input
              type="text"
              value={formData.company_name}
              onChange={(e) => setFormData({ ...formData, company_name: e.target.value })}
              className="w-full"
              placeholder="Production company"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-resolveTextDim mb-1">
              Description
            </label>
            <textarea
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              className="w-full h-20 resize-none"
              placeholder="Project description"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-resolveTextDim mb-1">
                Default FPS
              </label>
              <select
                value={formData.default_fps}
                onChange={(e) => setFormData({ ...formData, default_fps: parseFloat(e.target.value) })}
                className="w-full"
              >
                <option value="23.976">23.976</option>
                <option value="24">24</option>
                <option value="25">25</option>
                <option value="29.97">29.97</option>
                <option value="30">30</option>
                <option value="50">50</option>
                <option value="59.94">59.94</option>
                <option value="60">60</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-resolveTextDim mb-1">
                Default Resolution
              </label>
              <select
                value={formData.default_resolution}
                onChange={(e) => setFormData({ ...formData, default_resolution: e.target.value })}
                className="w-full"
              >
                <option value="1920x1080">1920x1080 (HD)</option>
                <option value="3840x2160">3840x2160 (4K UHD)</option>
                <option value="4096x2160">4096x2160 (4K DCI)</option>
                <option value="1280x720">1280x720 (HD 720p)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-resolveTextDim mb-1">
              Transcripts Folder
            </label>
            <div className="flex space-x-2">
              <input
                type="text"
                value={formData.transcripts_folder_path}
                onChange={(e) => setFormData({ ...formData, transcripts_folder_path: e.target.value })}
                className="flex-1"
                placeholder="/path/to/transcripts"
              />
              <button
                type="button"
                onClick={selectTranscriptsFolder}
                className="px-3 py-1.5 bg-resolvePanel border border-resolveBorder hover:border-resolveAccent text-sm"
              >
                Browse
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-resolveTextDim mb-1">
              Project Image
            </label>
            <div className="flex space-x-2">
              <input
                type="text"
                value={formData.image_path}
                onChange={(e) => setFormData({ ...formData, image_path: e.target.value })}
                className="flex-1"
                placeholder="/path/to/image.jpg"
                readOnly
              />
              <button
                type="button"
                onClick={selectImage}
                className="px-3 py-1.5 bg-resolvePanel border border-resolveBorder hover:border-resolveAccent text-sm"
              >
                Browse
              </button>
            </div>
            {imagePreview && (
              <div className="mt-2 p-2 bg-resolveBg rounded">
                <img
                  src={imagePreview}
                  alt="Preview"
                  className="w-full h-32 object-cover rounded"
                />
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex justify-end space-x-3 pt-4 border-t border-resolveBorder">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-resolvePanel border border-resolveBorder hover:border-resolveTextDim text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 bg-resolveAccent hover:bg-resolveAccentHover text-black font-semibold text-sm rounded"
            >
              Create Project
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// =============================================================================
// IMAGE PREVIEW COMPONENT
// =============================================================================

/**
 * ImagePreview - Displays image files in the Inspector
 * @param {Object} props
 * @param {string} props.imagePath - Path to the original image
 * @param {string} props.thumbnailPath - Path to the cached thumbnail
 */
function ImagePreview({ imagePath, thumbnailPath }) {
  const [imageUrl, setImageUrl] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadImage();
  }, [imagePath, thumbnailPath]);

  const loadImage = async () => {
    setLoading(true);
    try {
      // Try to load the thumbnail first, then fall back to original
      const pathToLoad = thumbnailPath || imagePath;
      if (pathToLoad) {
        const dataUrl = await window.api.getImageDataUrl(pathToLoad);
        setImageUrl(dataUrl);
      }
    } catch (error) {
      console.error('Error loading image:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-black rounded overflow-hidden">
      <div className="aspect-video bg-black flex items-center justify-center">
        {loading ? (
          <span className="text-resolveTextMuted text-xs">Loading...</span>
        ) : imageUrl ? (
          <img
            src={imageUrl}
            alt="Preview"
            className="max-w-full max-h-full object-contain"
          />
        ) : (
          <div className="text-resolveTextMuted text-4xl">🖼️</div>
        )}
      </div>
    </div>
  );
}

// =============================================================================
// AUDIO PREVIEW COMPONENT
// =============================================================================

/**
 * AudioPreview - Audio player with waveform visualization
 * @param {Object} props
 * @param {string} props.audioPath - Path to the audio file
 * @param {number[]} props.waveformData - Array of normalized amplitude values
 */
function AudioPreview({ audioPath, waveformData }) {
  const audioRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const handleLoadedMetadata = () => {
      setDuration(audio.duration);
    };

    const handleTimeUpdate = () => {
      setCurrentTime(audio.currentTime);
    };

    const handleEnded = () => {
      setIsPlaying(false);
    };

    audio.addEventListener('loadedmetadata', handleLoadedMetadata);
    audio.addEventListener('timeupdate', handleTimeUpdate);
    audio.addEventListener('ended', handleEnded);

    return () => {
      audio.removeEventListener('loadedmetadata', handleLoadedMetadata);
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      audio.removeEventListener('ended', handleEnded);
    };
  }, []);

  const togglePlayPause = () => {
    const audio = audioRef.current;
    if (!audio) return;

    if (isPlaying) {
      audio.pause();
    } else {
      audio.play();
    }
    setIsPlaying(!isPlaying);
  };

  const formatTime = (seconds) => {
    if (isNaN(seconds)) return '0:00';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="bg-black rounded overflow-hidden">
      {/* Audio element (hidden) */}
      <audio ref={audioRef} src={`file://${audioPath}`} preload="metadata" />

      {/* Visual representation with interactive waveform */}
      <div className="aspect-video bg-resolveBg flex flex-col items-center justify-center p-4">
        <div className="text-5xl mb-4">🎵</div>
        <div className="w-full">
          <WaveformCanvas
            data={waveformData}
            color="#06b6d4"
            height={80}
            playheadPosition={duration > 0 ? currentTime / duration : 0}
            onSeek={(pos) => {
              const audio = audioRef.current;
              if (audio && duration > 0) {
                const newTime = pos * duration;
                audio.currentTime = newTime;
                setCurrentTime(newTime);
              }
            }}
            interactive={true}
          />
        </div>
      </div>

      {/* Controls */}
      <div className="bg-resolvePanel p-3 space-y-2">
        {/* Play button and time */}
        <div className="flex items-center justify-between">
          <button
            onClick={togglePlayPause}
            className="w-8 h-8 flex items-center justify-center bg-resolveBg hover:bg-resolveAccent hover:text-black rounded transition-colors"
          >
            {isPlaying ? (
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                <path d="M6 4h4v16H6V4zm8 0h4v16h-4V4z"/>
              </svg>
            ) : (
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                <path d="M8 5v14l11-7z"/>
              </svg>
            )}
          </button>

          <div className="text-xs text-resolveTextDim">
            <span className="text-resolveAccent">{formatTime(currentTime)}</span>
            <span className="text-resolveTextMuted"> / </span>
            <span>{formatTime(duration)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

// =============================================================================
// WAVEFORM CANVAS COMPONENT
// =============================================================================

/**
 * WaveformCanvas - Renders audio waveform visualization with optional playhead
 * @param {Object} props
 * @param {number[]|Object} props.data - Array of normalized amplitude values (0.0 to 1.0) or multichannel object
 * @param {string} props.color - Color for waveform bars (default: cyan accent)
 * @param {number} props.height - Canvas height in pixels (default: 60)
 * @param {number} props.playheadPosition - Current playback position (0.0 to 1.0)
 * @param {Function} props.onSeek - Callback when user clicks to seek (receives 0.0 to 1.0)
 * @param {boolean} props.interactive - Whether the waveform is clickable for seeking
 */
function WaveformCanvas({ data, color = '#06b6d4', height = 60, playheadPosition = null, onSeek = null, interactive = false }) {
  const canvasRef = useRef(null);
  const containerRef = useRef(null);

  // Normalize data - handle both array and multichannel object formats
  const normalizedData = React.useMemo(() => {
    if (!data) return null;

    // If it's already an array, use it directly
    if (Array.isArray(data)) return data;

    // If it's a multichannel object, merge channels by taking max amplitude at each point
    if (typeof data === 'object') {
      const channels = Object.values(data);
      if (channels.length === 0) return null;

      const firstChannel = channels[0];
      if (!Array.isArray(firstChannel)) return null;

      // Merge all channels by taking the max at each point
      return firstChannel.map((_, idx) =>
        Math.max(...channels.map(ch => ch[idx] || 0))
      );
    }

    return null;
  }, [data]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;

    if (!canvas || !container) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Handle responsive width
    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const width = entry.contentRect.width;
        if (width > 0) {
          drawWaveform(ctx, canvas, normalizedData, color, width, height, playheadPosition);
        }
      }
    });

    resizeObserver.observe(container);

    // Initial draw
    const initialWidth = container.clientWidth;
    if (initialWidth > 0) {
      drawWaveform(ctx, canvas, normalizedData, color, initialWidth, height, playheadPosition);
    }

    return () => {
      resizeObserver.disconnect();
    };
  }, [normalizedData, color, height]);

  // Redraw when playhead position changes
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;

    if (!canvas || !container) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = container.clientWidth;
    if (width > 0) {
      drawWaveform(ctx, canvas, normalizedData, color, width, height, playheadPosition);
    }
  }, [playheadPosition, normalizedData, color, height]);

  // Draw waveform function
  const drawWaveform = (ctx, canvas, waveformData, waveformColor, width, canvasHeight, playhead) => {
    // Set canvas dimensions (account for device pixel ratio for crisp rendering)
    const dpr = window.devicePixelRatio || 1;
    canvas.width = width * dpr;
    canvas.height = canvasHeight * dpr;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${canvasHeight}px`;
    ctx.scale(dpr, dpr);

    // Clear canvas
    ctx.clearRect(0, 0, width, canvasHeight);

    // Draw background
    ctx.fillStyle = '#1a1a1a';
    ctx.fillRect(0, 0, width, canvasHeight);

    if (!waveformData || waveformData.length === 0) {
      return;
    }

    // Calculate bar width and spacing
    const barCount = waveformData.length;
    const barWidth = Math.max(1, (width / barCount) - 1);
    const barSpacing = width / barCount;
    const centerY = canvasHeight / 2;

    // Draw waveform bars (mirrored around center)
    ctx.fillStyle = waveformColor;

    for (let i = 0; i < barCount; i++) {
      const amplitude = waveformData[i] || 0;
      const barHeight = Math.max(1, amplitude * (canvasHeight - 4)); // Leave 2px padding top/bottom
      const x = i * barSpacing;
      const y = centerY - barHeight / 2;

      // Draw bar with slight rounded corners for polish
      ctx.beginPath();
      ctx.roundRect(x, y, barWidth, barHeight, 1);
      ctx.fill();
    }

    // Draw center line (subtle)
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, centerY);
    ctx.lineTo(width, centerY);
    ctx.stroke();

    // Draw playhead if position is provided
    if (playhead !== null && playhead >= 0 && playhead <= 1) {
      const playheadX = playhead * width;

      // Draw playhead line
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(playheadX, 0);
      ctx.lineTo(playheadX, canvasHeight);
      ctx.stroke();

      // Draw small triangle at top
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(playheadX - 4, 0);
      ctx.lineTo(playheadX + 4, 0);
      ctx.lineTo(playheadX, 6);
      ctx.closePath();
      ctx.fill();
    }
  };

  // Dragging state
  const [isDragging, setIsDragging] = useState(false);

  // Calculate position from mouse event
  const getPositionFromEvent = (e, element) => {
    const rect = element.getBoundingClientRect();
    const x = e.clientX - rect.left;
    return Math.max(0, Math.min(1, x / rect.width));
  };

  // Handle mouse down - start dragging
  const handleMouseDown = (e) => {
    if (!interactive || !onSeek) return;
    e.preventDefault();
    setIsDragging(true);

    const position = getPositionFromEvent(e, e.currentTarget);
    onSeek(position);
  };

  // Handle mouse move - update position while dragging
  const handleMouseMove = (e) => {
    if (!isDragging || !interactive || !onSeek || !containerRef.current) return;

    const position = getPositionFromEvent(e, containerRef.current);
    onSeek(position);
  };

  // Handle mouse up - stop dragging
  const handleMouseUp = () => {
    setIsDragging(false);
  };

  // Add global mouse event listeners for dragging outside the element
  useEffect(() => {
    if (isDragging) {
      const handleGlobalMouseMove = (e) => {
        if (!containerRef.current || !onSeek) return;
        const position = getPositionFromEvent(e, containerRef.current);
        onSeek(position);
      };

      const handleGlobalMouseUp = () => {
        setIsDragging(false);
      };

      window.addEventListener('mousemove', handleGlobalMouseMove);
      window.addEventListener('mouseup', handleGlobalMouseUp);

      return () => {
        window.removeEventListener('mousemove', handleGlobalMouseMove);
        window.removeEventListener('mouseup', handleGlobalMouseUp);
      };
    }
  }, [isDragging, onSeek]);

  // Handle no data case
  if (!normalizedData || normalizedData.length === 0) {
    return (
      <div
        className="w-full bg-resolveBg rounded flex items-center justify-center text-xs text-resolveTextMuted"
        style={{ height: `${height}px` }}
      >
        No audio waveform
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={`w-full ${interactive ? 'cursor-pointer select-none' : ''}`}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
    >
      <canvas
        ref={canvasRef}
        className="w-full rounded"
        style={{ height: `${height}px` }}
      />
    </div>
  );
}

// =============================================================================
// UTILITY COMPONENTS
// =============================================================================

function InfoRow({ label, value, className = '' }) {
  return (
    <div className="flex justify-between">
      <span className="text-resolveTextMuted">{label}:</span>
      <span className={`text-resolveText ${className}`}>{value || '-'}</span>
    </div>
  );
}

// =============================================================================
// UTILITY FUNCTIONS
// =============================================================================

function formatDuration(seconds) {
  if (!seconds) return '0:00';
  const sec = parseFloat(seconds);
  const hours = Math.floor(sec / 3600);
  const minutes = Math.floor((sec % 3600) / 60);
  const secs = Math.floor(sec % 60);

  if (hours > 0) {
    return `${hours}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }
  return `${minutes}:${secs.toString().padStart(2, '0')}`;
}

function formatFileSize(bytes) {
  if (!bytes) return '0 B';
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(2)} ${sizes[i]}`;
}

// =============================================================================
// RENDER
// =============================================================================

const root = createRoot(document.getElementById('root'));
root.render(<App />);
