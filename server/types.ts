export type OnlineMember = {
  userId: string;
  displayName: string;
  role: 'host' | 'guest';
  isMuted: boolean;
  socketId: string;
};

export type RoomStateSnapshot = {
  code: string;
  hostId: string;
  title: string | null;
  allowRequests: boolean;
  mediaUrl: string;
  mediaType: 'youtube' | 'mp4' | 'hls';
  subtitleUrl: string | null;
  captionLanguageCode: string | null;
  queue: MediaRequestItem[];
  status: 'active' | 'closed';
  isPlaying: boolean;
  positionSec: number;
  expiresAt: string;
};

export type ChatMessageItem = {
  id: string;
  userId: string;
  displayName: string;
  body: string;
  createdAt: string;
};

export type BookmarkItem = {
  id: string;
  userId: string;
  displayName: string;
  positionSec: number;
  note: string;
  createdAt: string;
  updatedAt: string;
};

export type SyncAction = 'play' | 'pause' | 'seek' | 'heartbeat';

export type SyncStatePayload = {
  action: SyncAction;
  isPlaying: boolean;
  positionSec: number;
  serverTime: number;
  hostId: string;
};

export type MediaRequestItem = {
  id: string;
  userId: string;
  displayName: string;
  mediaUrl: string;
  mediaType: 'youtube' | 'mp4' | 'hls';
  status: 'pending' | 'accepted' | 'rejected';
  createdAt: string;
};
