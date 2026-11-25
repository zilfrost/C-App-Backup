'use client';

import { useEffect } from 'react';

interface ErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function Error({ error, reset }: ErrorProps) {
  useEffect(() => {
    console.error('[AutoEmbedded Academy Error]', error);
  }, [error]);

  return (
    <div className="flex items-center justify-center min-h-[60vh] px-4">
      <div className="max-w-lg w-full bg-[#161b22] border border-red-900/50 rounded-lg p-6">
        {/* Error header */}
        <div className="flex items-center gap-3 mb-4">
          <div className="w-3 h-3 rounded-full bg-red-500 animate-pulse" />
          <span className="text-xs font-mono text-red-400 uppercase tracking-widest">
            E_OS_SYSTEM_ERROR
          </span>
        </div>

        {/* Error title */}
        <h2 className="text-lg font-semibold text-gray-100 mb-2">
          Kernel Panic — Unhandled Exception
        </h2>

        {/* Error message */}
        <div className="bg-[#0d1117] border border-red-900/30 rounded p-3 mb-4 font-mono text-sm">
          <div className="text-gray-500 text-xs mb-1">/* Error Detail */</div>
          <p className="text-red-400 break-words">
            {error.message || 'An unexpected error occurred in the application runtime.'}
          </p>
          {error.digest && (
            <p className="text-gray-600 text-xs mt-2">
              Digest: <span className="text-amber-400">{error.digest}</span>
            </p>
          )}
        </div>

        {/* OSEK-style stack info */}
        <div className="text-xs font-mono text-gray-600 mb-5 space-y-1">
          <div>
            <span className="text-gray-500">StatusType</span>{' '}
            <span className="text-cyan-400">GetTaskState</span>() ={' '}
            <span className="text-red-400">E_OS_STATE</span>
          </div>
          <div>
            <span className="text-gray-500">void</span>{' '}
            <span className="text-cyan-400">ErrorHook</span>(
            <span className="text-amber-400">OSServiceIdType</span> service)
          </div>
        </div>

        {/* Recovery actions */}
        <div className="flex gap-3">
          <button
            onClick={reset}
            className="flex-1 px-4 py-2 bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/30 hover:border-cyan-500/60 text-cyan-400 text-sm font-mono rounded transition-all duration-150"
          >
            ActivateTask(Recovery)
          </button>
          <button
            onClick={() => window.location.href = '/'}
            className="flex-1 px-4 py-2 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 hover:border-amber-500/60 text-amber-400 text-sm font-mono rounded transition-all duration-150"
          >
            OS_ShutdownOS()
          </button>
        </div>
      </div>
    </div>
  );
}
