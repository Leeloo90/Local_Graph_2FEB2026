import React, { useState, useEffect } from 'react';
import { createRoot } from 'react-dom/client';

const App = () => {
    const [project, setProject] = useState(null);
    const [mediaPool, setMediaPool] = useState([]);
    const [activeAsset, setActiveAsset] = useState(null);
    const [selectedAssets, setSelectedAssets] = useState(new Set());
    const [lastSelectedId, setLastSelectedId] = useState(null);
    const [dragBoxStart, setDragBoxStart] = useState(null);
    const [dragBoxEnd, setDragBoxEnd] = useState(null);
    const [draggingAssets, setDraggingAssets] = useState(null);

    // Initial Load: Check for existing project
    useEffect(() => {
        async function fetchProject() {
            const projects = await window.api.getProjects();
            if (projects.length > 0) setProject(projects[0]);
        }
        fetchProject();
    }, []);

    // Load media pool when project changes
    useEffect(() => {
        if (project) {
            const loadMedia = async () => {
                const assets = await window.api.getMediaPool(project.id);
                setMediaPool(assets);
            };
            loadMedia();
        }
    }, [project]);

    // Refresh Media Pool
    const refreshMedia = async () => {
        if (project) {
            const assets = await window.api.getMediaPool(project.id);
            setMediaPool(assets);
        }
    };

    const handleImport = async () => {
        await window.api.importMedia();
        refreshMedia();
    };

    const handleSync = async () => {
        if (!project) return;
        await window.api.syncTranscripts(project.id);
        refreshMedia();
    };

    const handleAssetClick = (asset, e) => {
        // Prevent event bubbling to parent containers
        e.stopPropagation();

        if (e.shiftKey && lastSelectedId) {
            // Shift+click: Range selection - select all assets between last selected and current
            const lastIndex = mediaPool.findIndex(a => a.id === lastSelectedId);
            const currentIndex = mediaPool.findIndex(a => a.id === asset.id);
            
            const start = Math.min(lastIndex, currentIndex);
            const end = Math.max(lastIndex, currentIndex);
            
            const newSelection = new Set();
            for (let i = start; i <= end; i++) {
                newSelection.add(mediaPool[i].id);
            }
            setSelectedAssets(newSelection);
            // Show the last clicked asset (current one) in inspector
            setActiveAsset(asset);
            // Keep lastSelectedId for potential further range selections
        } else if (e.ctrlKey || e.metaKey) {
            // Ctrl/Cmd+click: add or remove from selection
            const newSelection = new Set(selectedAssets);
            if (newSelection.has(asset.id)) {
                newSelection.delete(asset.id);
            } else {
                newSelection.add(asset.id);
            }
            setSelectedAssets(newSelection);
            setActiveAsset(asset);
            setLastSelectedId(asset.id);
        } else {
            // Regular click: single select
            const newSelection = new Set([asset.id]);
            setSelectedAssets(newSelection);
            setActiveAsset(asset);
            setLastSelectedId(asset.id);
        }
    };

    const handleMediaPoolMouseDown = (e) => {
        // Only start drag box if clicking on empty space (not on an asset)
        if (e.target.closest('[data-asset]')) return;
        
        const rect = e.currentTarget.getBoundingClientRect();
        setDragBoxStart({
            x: e.clientX - rect.left,
            y: e.clientY - rect.top
        });
        setDragBoxEnd(null);
    };

    const handleMediaPoolMouseMove = (e) => {
        if (!dragBoxStart) return;
        
        const rect = e.currentTarget.getBoundingClientRect();
        setDragBoxEnd({
            x: e.clientX - rect.left,
            y: e.clientY - rect.top
        });
    };

    const handleMediaPoolMouseUp = (e) => {
        // Only process drag box if we actually started dragging (have both start and end)
        if (dragBoxStart && dragBoxEnd) {
            // Get all asset elements in the media pool
            const assetElements = document.querySelectorAll('[data-asset]');
            const rect = e.currentTarget.getBoundingClientRect();

            const minX = Math.min(dragBoxStart.x, dragBoxEnd.x);
            const maxX = Math.max(dragBoxStart.x, dragBoxEnd.x);
            const minY = Math.min(dragBoxStart.y, dragBoxEnd.y);
            const maxY = Math.max(dragBoxStart.y, dragBoxEnd.y);

            const newSelection = new Set();

            assetElements.forEach(element => {
                const assetRect = element.getBoundingClientRect();
                const elementMinX = assetRect.left - rect.left;
                const elementMaxX = assetRect.right - rect.left;
                const elementMinY = assetRect.top - rect.top;
                const elementMaxY = assetRect.bottom - rect.top;

                // Check if asset is within the drag box
                if (!(elementMaxX < minX || elementMinX > maxX || elementMaxY < minY || elementMinY > maxY)) {
                    newSelection.add(element.getAttribute('data-asset'));
                }
            });

            setSelectedAssets(newSelection);
        }
        
        setDragBoxStart(null);
        setDragBoxEnd(null);
    };

    const handleAssetDragStart = (asset, e) => {
        // If dragging an asset that's not in selection, only drag that one
        let assetsToDrag = selectedAssets;
        if (!selectedAssets.has(asset.id)) {
            assetsToDrag = new Set([asset.id]);
            setSelectedAssets(assetsToDrag);
        }
        setDraggingAssets(Array.from(assetsToDrag));
        e.dataTransfer.effectAllowed = 'move';
    };

    const handleDragOver = (e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
    };

    const handleBinDrop = (e, binId) => {
        e.preventDefault();
        if (!draggingAssets) return;
        // Here you would implement the logic to move assets to a bin
        console.log(`Moving ${draggingAssets.length} assets to bin ${binId}:`, draggingAssets);
        setDraggingAssets(null);
        setSelectedAssets(new Set());
    };

    if (!project) {
        return (
            <div className="flex h-screen items-center justify-center bg-black">
                <div className="bg-resolvePanel p-8 border border-resolveBorder rounded-lg shadow-2xl w-96">
                    <h1 className="text-resolveAccent font-bold mb-6 tracking-widest uppercase">New Story Graph</h1>
                    <div className="space-y-4">
                        <input id="pName" placeholder="Project Name" className="w-full bg-resolveBg p-2 border border-resolveBorder text-sm" />
                        <input id="pTrans" placeholder="Transcript Folder Path" className="w-full bg-resolveBg p-2 border border-resolveBorder text-sm" />
                        <button 
                            onClick={() => setProject({id: 'temp', name: 'Loading...'})} 
                            className="w-full bg-resolveAccent text-black font-bold py-2 text-xs uppercase"
                        >
                            Create Project
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="flex flex-col h-screen select-none">
            {/* Top Navigation Bar */}
            <div className="h-10 bg-black border-b border-resolveBorder flex items-center px-4 justify-between">
                <div className="flex items-center space-x-6">
                    <span className="text-resolveAccent font-bold text-xs tracking-tighter">STORY GRAPH v4.5</span>
                    <span className="text-[10px] text-gray-500">{project.name}</span>
                </div>
                <div className="flex space-x-2">
                    <button onClick={handleImport} className="text-[10px] bg-gray-800 px-3 py-1 hover:bg-gray-700 border border-gray-600">IMPORT</button>
                    <button onClick={handleSync} className="text-[10px] bg-gray-800 px-3 py-1 hover:bg-gray-700 border border-gray-600">SYNC TRANSCRIPTS</button>
                </div>
            </div>

            {/* Main Layout Area */}
            <div className="flex flex-1 overflow-hidden">
                
                {/* 1. Media Pool Panel */}
                <div className="w-2/3 bg-resolveBg border-r border-resolveBorder flex flex-col">
                    <div className="h-8 bg-resolvePanel flex items-center px-3 border-b border-resolveBorder">
                        <span className="text-[9px] font-bold uppercase text-gray-400">Media Pool ({selectedAssets.size} selected)</span>
                    </div>
                    <div 
                        className="flex-1 overflow-y-auto p-4 grid grid-cols-4 gap-4 align-top content-start relative"
                        onMouseDown={handleMediaPoolMouseDown}
                        onMouseMove={handleMediaPoolMouseMove}
                        onMouseUp={handleMediaPoolMouseUp}
                        onMouseLeave={() => {
                            setDragBoxStart(null);
                            setDragBoxEnd(null);
                        }}
                    >
                        {mediaPool.length > 0 ? (
                            mediaPool.map(asset => {
                                const isSelected = selectedAssets.has(asset.id);
                                return (
                                    <div 
                                        key={asset.id}
                                        data-asset={asset.id}
                                        onClick={(e) => handleAssetClick(asset, e)}
                                        draggable
                                        onDragStart={(e) => handleAssetDragStart(asset, e)}
                                        className={`group p-2 border cursor-move ${isSelected ? 'border-resolveAccent bg-blue-900 shadow-lg' : activeAsset?.id === asset.id ? 'border-resolveAccent bg-gray-800' : 'border-transparent bg-resolvePanel'} hover:border-gray-500 transition-all`}
                                    >
                                        <div className="aspect-video bg-black relative flex items-center justify-center overflow-hidden">
                                            <span className="text-[8px] text-gray-700 italic">No Thumbnail</span>
                                            {asset.has_transcript === 1 && (
                                                <div className="absolute top-1 right-1 w-2 h-2 rounded-full bg-resolveAccent shadow-[0_0_5px_cyan]"></div>
                                            )}
                                            {isSelected && (
                                                <div className="absolute top-1 left-1 w-4 h-4 bg-resolveAccent rounded border-2 border-white flex items-center justify-center">
                                                    <span className="text-[8px] font-bold">✓</span>
                                                </div>
                                            )}
                                        </div>
                                        <div className="mt-2 text-[10px] truncate leading-tight">{asset.clean_name}</div>
                                        <div className="text-[9px] text-gray-500">{asset.fps} fps</div>
                                    </div>
                                );
                            })
                        ) : (
                            <div className="col-span-4 flex items-center justify-center h-32 text-gray-500">
                                <p>No media assets. Click IMPORT to add files.</p>
                            </div>
                        )}

                        {/* Drag Box Visualization */}
                        {dragBoxStart && dragBoxEnd && (
                            <div
                                className="absolute bg-cyan-500 border-2 border-cyan-400 opacity-20 pointer-events-none z-50"
                                style={{
                                    left: `${Math.min(dragBoxStart.x, dragBoxEnd.x)}px`,
                                    top: `${Math.min(dragBoxStart.y, dragBoxEnd.y)}px`,
                                    width: `${Math.abs(dragBoxEnd.x - dragBoxStart.x)}px`,
                                    height: `${Math.abs(dragBoxEnd.y - dragBoxStart.y)}px`
                                }}
                            />
                        )}
                    </div>
                </div>

                {/* 2. Inspector / Transcript Panel */}
                <div className="w-1/3 bg-resolvePanel flex flex-col">
                    <div className="h-8 bg-resolveBg flex items-center px-3 border-b border-resolveBorder">
                        <span className="text-[9px] font-bold uppercase text-gray-400">Inspector & Bins</span>
                    </div>
                    <div className="flex-1 overflow-y-auto">
                        {activeAsset ? (
                            <div className="p-4 space-y-4">
                                <div className="text-resolveAccent text-xs font-bold uppercase border-b border-gray-700 pb-1">File Info</div>
                                <div className="grid grid-cols-2 gap-y-1 text-[10px]">
                                    <span className="text-gray-500">Path:</span> <span className="truncate">{activeAsset.file_path}</span>
                                    <span className="text-gray-500">Start TC:</span> <span>{activeAsset.file_start_tc}</span>
                                    <span className="text-gray-500">Duration:</span> <span>{activeAsset.duration}s</span>
                                </div>

                                <div className="text-resolveAccent text-xs font-bold uppercase border-b border-gray-700 pb-1 mt-6">Transcript</div>
                                <div className="bg-resolveBg p-3 rounded h-40 overflow-y-auto text-xs leading-relaxed font-serif italic text-gray-400">
                                    {activeAsset.has_transcript ? "Ready for text-based editing..." : "No transcript linked. Click Sync to process watch folder."}
                                </div>
                            </div>
                        ) : (
                            <div className="flex-1 flex items-center justify-center text-[10px] text-gray-600 italic p-4">Select an asset to view metadata</div>
                        )}

                        {/* Bins Section */}
                        <div className="p-4 border-t border-gray-700">
                            <div className="text-resolveAccent text-xs font-bold uppercase border-b border-gray-700 pb-1 mb-3">Organization Bins</div>
                            <div className="space-y-2">
                                {['Scene', 'Audio', 'Reject', 'Archive'].map((binName) => (
                                    <div
                                        key={binName}
                                        onDragOver={handleDragOver}
                                        onDrop={(e) => handleBinDrop(e, binName)}
                                        className={`p-3 border-2 border-dashed rounded text-center cursor-drop ${draggingAssets ? 'border-resolveAccent bg-blue-900 bg-opacity-20' : 'border-gray-600 bg-gray-900 bg-opacity-30'} transition-all hover:border-resolveAccent`}
                                    >
                                        <div className="text-xs font-bold text-gray-300">{binName}</div>
                                        <div className="text-[9px] text-gray-500">Drop assets here</div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Bottom Status Bar */}
            <div className="h-6 bg-black border-t border-resolveBorder flex items-center px-4 justify-between text-[9px] text-gray-500">
                <span>Story Graph Master Engine</span>
                <span className="text-resolveAccent uppercase tracking-widest">{mediaPool.length} Assets Loaded</span>
            </div>
        </div>
    );
};

const root = createRoot(document.getElementById('root'));
root.render(<App />);