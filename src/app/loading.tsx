export default function Loading() {
  return (
    <div className="flex items-center justify-center min-h-[60vh]">
      <div className="flex flex-col items-center gap-4">
        {/* Animated OSEK-style task scheduler spinner */}
        <div className="relative w-16 h-16">
          <div className="absolute inset-0 rounded-full border-2 border-[#161b22]" />
          <div className="absolute inset-0 rounded-full border-2 border-t-cyan-400 border-r-cyan-400/50 border-b-transparent border-l-transparent animate-spin" />
          <div className="absolute inset-2 rounded-full border-2 border-t-transparent border-r-transparent border-b-amber-400/50 border-l-amber-400 animate-spin [animation-direction:reverse] [animation-duration:0.6s]" />
        </div>
        <div className="text-sm text-gray-500 font-mono">
          <span className="text-cyan-400">OS_StartOS</span>
          <span className="text-gray-600">(</span>
          <span className="text-amber-400">OSDEFAULTAPPMODE</span>
          <span className="text-gray-600">)</span>
          <span className="animate-pulse">_</span>
        </div>
      </div>
    </div>
  );
}
