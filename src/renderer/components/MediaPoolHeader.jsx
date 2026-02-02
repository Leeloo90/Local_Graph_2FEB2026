// src/renderer/components/MediaPoolHeader.jsx
const handleImport = async () => {
  // This triggers the Main process to run ffprobe and update SQLite
  const newAsset = await window.api.importMedia(); 
  console.log("Forensic Ingest Complete:", newAsset.clean_name);
};

return (
  <button 
    onClick={handleImport}
    className="bg-[#2b2b2b] hover:bg-[#3d3d3d] text-[#d1d1d1] px-3 py-1 border border-[#444] text-xs uppercase"
  >
    Import Media
  </button>
);