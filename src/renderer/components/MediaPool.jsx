// src/renderer/components/MediaPool.jsx
export const MediaPool = ({ assets }) => {
  return (
    <div className="flex-1 bg-[#1a1a1a] border-r border-[#333]">
      <div className="bg-[#2b2b2b] p-2 flex justify-between border-b border-[#333]">
        <span className="text-xs uppercase font-bold tracking-widest">Media Pool</span>
        <button onClick={() => window.api.syncTranscripts()} className="text-cyan-500 text-xs hover:underline">
          SYNC TRANSCRIPTS
        </button>
      </div>
      <div className="grid grid-cols-4 gap-4 p-4">
        {assets.map(asset => (
          <div key={asset.id} className="bg-[#262626] border border-[#333] p-2">
            <div className="aspect-video bg-black mb-2 flex items-center justify-center text-xs">
              {asset.clean_name}
            </div>
            <div className="text-[10px] truncate">{asset.file_name}</div>
            {asset.has_transcript && <div className="text-[8px] text-cyan-400 mt-1">● TRANSCRIPT LINKED</div>}
          </div>
        ))}
      </div>
    </div>
  );
};