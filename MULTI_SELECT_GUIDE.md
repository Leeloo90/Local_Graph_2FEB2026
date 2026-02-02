# Multi-Select Media Pool Features

## Overview
The media pool now supports multiple asset selection and dragging to organizational bins.

## Selection Methods

### 1. **Single Click**
- Click any media asset to select it individually
- Single selection highlights the asset with a border and shows active state

### 2. **Shift+Click (Toggle Selection)**
- Hold **Shift** and click assets to toggle them on/off in the selection
- Build up a multi-asset selection by Shift+clicking multiple items
- Each asset with a cyan checkmark (✓) is selected

### 3. **Ctrl/Cmd+Click (Add to Selection)**
- Hold **Ctrl** (Windows/Linux) or **Cmd** (Mac) and click to add assets to selection
- Useful for quickly building selections without deselecting others

### 4. **Drag-Box Selection**
- Click and drag across empty space in the media pool to create a selection box
- All assets within the blue drag box will be selected when you release
- The selection count appears in the header: "Media Pool (X selected)"

## Visual Feedback

- **Selected Assets**: Display cyan border, blue background, and a checkmark (✓) in the corner
- **Active Asset**: Shows cyan border even when not in multi-select
- **Drag Box**: Blue semi-transparent overlay shows the area of selection
- **Selection Count**: Header shows how many assets are currently selected

## Dragging Selected Assets to Bins

### Multi-Select Drag & Drop:
1. **Select multiple assets** using any of the methods above
2. **Drag any selected asset** to an organizational bin
   - All selected assets will move together to that bin
3. **Drop** into a bin (Scene, Audio, Reject, or Archive)

### Available Bins:
- **Scene**: For scene/take clips
- **Audio**: For audio-only content
- **Reject**: For unusable takes
- **Archive**: For storage/reference material

### Bin Actions:
- Bins show a dashed border when empty
- Drag over a bin to highlight it (cyan border lights up)
- Drop releases all selected assets into that bin
- Selection is cleared after successful drop

## Tips & Tricks

- You can still click individual assets to inspect metadata in the Inspector panel
- The selected asset count in the header updates in real-time
- Multiple selections are preserved until you click elsewhere or complete a drag operation
- Shift+click works on the first asset to start a selection; subsequent Shift+clicks toggle inclusion
