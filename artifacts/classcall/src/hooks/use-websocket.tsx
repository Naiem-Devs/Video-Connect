import { useEffect, useRef, useState, useCallback } from 'react';
import { useAuth } from './use-auth';

interface WebSocketMessage {
  type: string;
  payload: any;
}

export function useWebSocket(classId?: number) {
  const { token } = useAuth();
  const ws = useRef<WebSocket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const listeners = useRef<Map<string, Set<(payload: any) => void>>>(new Map());

  useEffect(() => {
    if (!classId || !token) return;

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws?classId=${classId}&token=${token}`;

    let reconnectTimer: NodeJS.Timeout;

    const connect = () => {
      ws.current = new WebSocket(wsUrl);

      ws.current.onopen = () => {
        setIsConnected(true);
      };

      ws.current.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data) as WebSocketMessage;
          const typeListeners = listeners.current.get(data.type);
          if (typeListeners) {
            typeListeners.forEach(listener => listener(data.payload));
          }
        } catch (e) {
          console.error('Failed to parse WebSocket message', e);
        }
      };

      ws.current.onclose = () => {
        setIsConnected(false);
        // Attempt to reconnect after 3 seconds
        reconnectTimer = setTimeout(connect, 3000);
      };

      ws.current.onerror = (error) => {
        console.error('WebSocket error:', error);
      };
    };

    connect();

    return () => {
      clearTimeout(reconnectTimer);
      if (ws.current) {
        ws.current.close();
      }
    };
  }, [classId, token]);

  const subscribe = useCallback((type: string, callback: (payload: any) => void) => {
    if (!listeners.current.has(type)) {
      listeners.current.set(type, new Set());
    }
    listeners.current.get(type)!.add(callback);

    return () => {
      const typeListeners = listeners.current.get(type);
      if (typeListeners) {
        typeListeners.delete(callback);
      }
    };
  }, []);

  return { isConnected, subscribe };
}
