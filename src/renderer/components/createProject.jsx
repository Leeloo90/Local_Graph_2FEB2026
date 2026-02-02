// src/renderer/components/CreateProject.jsx
export const CreateProject = () => {
  return (
    <div className="bg-[#262626] p-8 rounded border border-[#333]">
      <h2 className="text-xl mb-4">New Project</h2>
      <input className="bg-[#1a1a1a] border border-[#444] p-2 w-full mb-2" placeholder="Project Name" />
      <input className="bg-[#1a1a1a] border border-[#444] p-2 w-full mb-4" placeholder="Transcripts Watch Folder Path" />
      <button className="bg-cyan-600 hover:bg-cyan-500 px-4 py-2 rounded">Create Project</button>
    </div>
  );
};