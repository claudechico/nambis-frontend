import React from 'react';
import { CheckCircle, Clock, Loader2, XCircle, AlertCircle } from 'lucide-react';

interface StatusBadgeProps {
  status: string;
  size?: 'sm' | 'md' | 'lg';
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, size = 'md' }) => {
  const statusLower = status.toLowerCase();
  
  const getStatusConfig = () => {
    if (statusLower === 'completed' || statusLower === 'processed' || statusLower === 'paid') {
      return {
        bg: 'bg-green-100',
        text: 'text-green-800',
        border: 'border-green-300',
        icon: CheckCircle,
        label: statusLower === 'processed' ? 'COMPLETED' : status.toUpperCase()
      };
    }
    if (statusLower === 'pending') {
      return {
        bg: 'bg-yellow-100',
        text: 'text-yellow-800',
        border: 'border-yellow-300',
        icon: Clock,
        label: 'PENDING'
      };
    }
    if (statusLower === 'active' || statusLower === 'processing') {
      return {
        bg: 'bg-blue-100',
        text: 'text-blue-800',
        border: 'border-blue-300',
        icon: Loader2,
        label: statusLower === 'active' ? 'ACTIVE' : 'PROCESSING'
      };
    }
    if (statusLower === 'cancelled' || statusLower === 'unpaid') {
      return {
        bg: 'bg-red-100',
        text: 'text-red-800',
        border: 'border-red-300',
        icon: XCircle,
        label: status.toUpperCase()
      };
    }
    if (statusLower === 'partial') {
      return {
        bg: 'bg-yellow-100',
        text: 'text-yellow-800',
        border: 'border-yellow-300',
        icon: AlertCircle,
        label: 'PARTIAL'
      };
    }
    return {
      bg: 'bg-gray-100',
      text: 'text-gray-800',
      border: 'border-gray-300',
      icon: AlertCircle,
      label: status.toUpperCase()
    };
  };

  const config = getStatusConfig();
  const Icon = config.icon;
  const iconSize = size === 'sm' ? 'h-3 w-3' : size === 'lg' ? 'h-4 w-4' : 'h-3 w-3';
  const textSize = size === 'sm' ? 'text-xs' : size === 'lg' ? 'text-sm' : 'text-xs';
  const padding = size === 'sm' ? 'px-2 py-0.5' : size === 'lg' ? 'px-3 py-1.5' : 'px-2 py-1';

  return (
    <span className={`inline-flex items-center ${padding} ${textSize} font-semibold rounded-full border ${config.bg} ${config.text} ${config.border}`}>
      <Icon className={`${iconSize} mr-1`} />
      {config.label}
    </span>
  );
};
