import React, { useState, useRef, useEffect } from 'react';
import { useCardGame } from '@/lib/stores/useCardGame';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Send, MessageCircle, X } from 'lucide-react';

interface ChatProps {
  minimized?: boolean;
}

export function Chat({ minimized = false }: ChatProps) {
  const { chatMessages, sendChat, playerName, gameState } = useCardGame();
  const [message, setMessage] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages]);

  const handleSend = () => {
    if (message.trim()) {
      sendChat(message.trim());
      setMessage('');
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  if (minimized && !isOpen) {
    return (
      <button
        onClick={() => setIsOpen(true)}
        className="fixed bottom-4 right-4 w-14 h-14 bg-blue-600 hover:bg-blue-700 text-white rounded-full shadow-lg flex items-center justify-center transition-all z-50"
      >
        <MessageCircle size={24} />
        {chatMessages.length > 0 && (
          <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white text-xs rounded-full flex items-center justify-center">
            {Math.min(chatMessages.length, 99)}
          </span>
        )}
      </button>
    );
  }

  const chatContent = (
    <div className={`${minimized ? 'fixed bottom-4 right-4 w-80 shadow-2xl z-50' : 'w-full'} bg-white rounded-lg border border-gray-200 overflow-hidden flex flex-col`}>
      <div className="bg-gray-100 px-4 py-2 flex items-center justify-between border-b">
        <h3 className="font-semibold text-gray-700">Chat</h3>
        {minimized && (
          <button 
            onClick={() => setIsOpen(false)}
            className="text-gray-500 hover:text-gray-700"
          >
            <X size={18} />
          </button>
        )}
      </div>

      <div className={`${minimized ? 'h-64' : 'h-48'} overflow-y-auto p-3 space-y-2 bg-gray-50`}>
        {chatMessages.length === 0 ? (
          <p className="text-center text-gray-400 text-sm py-4">
            No messages yet. Start chatting!
          </p>
        ) : (
          chatMessages.map((msg) => (
            <div 
              key={msg.id}
              className={`${
                msg.playerName === playerName 
                  ? 'bg-blue-100 ml-4' 
                  : 'bg-white mr-4'
              } rounded-lg p-2 shadow-sm`}
            >
              <div className="flex items-center gap-2 mb-1">
                <span className={`text-xs font-semibold ${
                  msg.playerName === playerName ? 'text-blue-600' : 'text-gray-600'
                }`}>
                  {msg.playerName === playerName ? 'You' : msg.playerName}
                </span>
                <span className="text-xs text-gray-400">
                  {new Date(msg.timestamp).toLocaleTimeString([], { 
                    hour: '2-digit', 
                    minute: '2-digit' 
                  })}
                </span>
              </div>
              <p className="text-sm text-gray-800">{msg.message}</p>
            </div>
          ))
        )}
        <div ref={messagesEndRef} />
      </div>

      <div className="p-2 bg-white border-t flex gap-2">
        <Input
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          onKeyPress={handleKeyPress}
          placeholder="Type a message..."
          className="flex-1"
        />
        <Button 
          onClick={handleSend}
          disabled={!message.trim()}
          size="icon"
          className="bg-blue-600 hover:bg-blue-700"
        >
          <Send size={18} />
        </Button>
      </div>
    </div>
  );

  return chatContent;
}
