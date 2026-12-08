import React from 'react';
import { Camera, Monitor, Printer, Smartphone, AlertCircle, CheckCircle2, Loader2, CircleOff } from 'lucide-react';
import { BoothDeviceStatuses, DeviceConnectionState, DeviceStatusSummary } from '../../shared/types';

interface DeviceStatusStripProps {
  devices: BoothDeviceStatuses;
  onDeviceClick?: (key: keyof BoothDeviceStatuses) => void;
}

function StateIcon({ state }: { state: DeviceConnectionState }) {
  switch (state) {
    case 'connected':
      return <CheckCircle2 className="w-3.5 h-3.5 text-[#3B6E52] shrink-0" />;
    case 'initialising':
      return <Loader2 className="w-3.5 h-3.5 text-[#8E6A3A] animate-spin shrink-0" />;
    case 'error':
      return <AlertCircle className="w-3.5 h-3.5 text-[#8E2E3B] shrink-0" />;
    default:
      return <CircleOff className="w-3.5 h-3.5 text-[#7A6B6C] shrink-0" />;
  }
}

function stateText(state: DeviceConnectionState): string {
  switch (state) {
    case 'connected':
      return 'Connected';
    case 'initialising':
      return 'Initialising';
    case 'error':
      return 'Error';
    default:
      return 'Disconnected';
  }
}

export const DeviceStatusStrip: React.FC<DeviceStatusStripProps> = ({ devices, onDeviceClick }) => {
  const items: Array<{
    key: keyof BoothDeviceStatuses;
    name: string;
    icon: React.ReactNode;
    info: DeviceStatusSummary;
  }> = [
    { key: 'camera', name: 'Camera', icon: <Camera className="w-3.5 h-3.5" />, info: devices.camera },
    { key: 'monitor', name: 'Monitor', icon: <Monitor className="w-3.5 h-3.5" />, info: devices.monitor },
    { key: 'printer', name: 'Printer', icon: <Printer className="w-3.5 h-3.5" />, info: devices.printer },
    { key: 'phone', name: 'Phone', icon: <Smartphone className="w-3.5 h-3.5" />, info: devices.phone },
  ];

  return (
    <div className="flex flex-wrap items-center gap-2">
      {items.map((item) => (
        <button
          key={item.key}
          type="button"
          onClick={() => onDeviceClick?.(item.key)}
          title={item.info.detail || item.info.label}
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#FFFDFD]/90 backdrop-blur-md border border-[#4A3436]/12 text-xs text-[#2B2324] hover:border-[#8E2E3B]/35 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span className="text-[#6B5D5E]">{item.icon}</span>
          <span className="font-medium">{item.name}</span>
          <span className="text-[#6B5D5E]/50" aria-hidden="true">·</span>
          <StateIcon state={item.info.state} />
          <span
            className={`font-medium ${
              item.info.state === 'connected'
                ? 'text-[#3B6E52]'
                : item.info.state === 'error'
                  ? 'text-[#8E2E3B]'
                  : 'text-[#6B5D5E]'
            }`}
          >
            {stateText(item.info.state)}
          </span>
        </button>
      ))}
    </div>
  );
};
