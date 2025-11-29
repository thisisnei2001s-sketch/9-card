import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { useCardGame } from '@/lib/stores/useCardGame';

interface PlayerStats {
  id: number;
  playerName: string;
  gamesPlayed: number;
  roundsPlayed: number;
  totalScore: number;
  highestRoundScore: number;
  lowestRoundScore: number;
  derbiesWon: number;
  breaksAchieved: number;
  threeOfAKindCount: number;
  straightFlushCount: number;
  straightCount: number;
}

interface GameHistory {
  id: number;
  roomCode: string;
  startedAt: string;
  endedAt: string | null;
  betAmount: number;
  totalRounds: number;
  hostName: string;
  playerNames: string[];
}

export function StatsScreen({ onBack }: { onBack: () => void }) {
  const { playerName } = useCardGame();
  const [leaderboard, setLeaderboard] = useState<PlayerStats[]>([]);
  const [myStats, setMyStats] = useState<PlayerStats | null>(null);
  const [recentGames, setRecentGames] = useState<GameHistory[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'leaderboard' | 'mystats' | 'history'>('leaderboard');

  useEffect(() => {
    async function fetchData() {
      try {
        const [leaderboardRes, gamesRes] = await Promise.all([
          fetch('/api/stats/leaderboard'),
          fetch('/api/games/recent')
        ]);

        if (leaderboardRes.ok) {
          const data = await leaderboardRes.json();
          setLeaderboard(data);
        }

        if (gamesRes.ok) {
          const data = await gamesRes.json();
          setRecentGames(data);
        }

        if (playerName) {
          const myStatsRes = await fetch(`/api/stats/player/${encodeURIComponent(playerName)}`);
          if (myStatsRes.ok) {
            const data = await myStatsRes.json();
            setMyStats(data);
          }
        }
      } catch (error) {
        console.error('Failed to fetch stats:', error);
      } finally {
        setLoading(false);
      }
    }

    fetchData();
  }, [playerName]);

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-green-800 to-green-900 flex items-center justify-center">
        <div className="text-white text-xl">Loading statistics...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-800 to-green-900 p-4">
      <div className="max-w-4xl mx-auto">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-3xl font-bold text-white">Statistics</h1>
          <Button onClick={onBack} variant="outline">
            Back to Menu
          </Button>
        </div>

        <div className="flex gap-2 mb-6">
          {['leaderboard', 'mystats', 'history'].map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab as any)}
              className={`px-4 py-2 rounded-lg font-medium transition-all ${
                activeTab === tab
                  ? 'bg-white text-green-800'
                  : 'bg-white/20 text-white hover:bg-white/30'
              }`}
            >
              {tab === 'leaderboard' ? 'Leaderboard' : 
               tab === 'mystats' ? 'My Stats' : 'Game History'}
            </button>
          ))}
        </div>

        {activeTab === 'leaderboard' && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white/95 backdrop-blur rounded-xl p-6 shadow-lg"
          >
            <h2 className="text-xl font-bold text-gray-800 mb-4">Top Players</h2>
            {leaderboard.length === 0 ? (
              <p className="text-gray-500 text-center py-8">No players yet. Play some games to appear on the leaderboard!</p>
            ) : (
              <div className="space-y-3">
                {leaderboard.map((player, index) => (
                  <motion.div
                    key={player.id}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: index * 0.05 }}
                    className={`flex items-center justify-between p-3 rounded-lg ${
                      player.playerName === playerName
                        ? 'bg-blue-100 border-2 border-blue-300'
                        : 'bg-gray-50'
                    }`}
                  >
                    <div className="flex items-center gap-4">
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-white ${
                        index === 0 ? 'bg-yellow-500' :
                        index === 1 ? 'bg-gray-400' :
                        index === 2 ? 'bg-amber-600' :
                        'bg-gray-300'
                      }`}>
                        {index + 1}
                      </div>
                      <div>
                        <div className="font-semibold text-gray-800">
                          {player.playerName}
                          {player.playerName === playerName && (
                            <span className="ml-2 text-blue-600 text-sm">(You)</span>
                          )}
                        </div>
                        <div className="text-sm text-gray-500">
                          {player.gamesPlayed} games | {player.roundsPlayed} rounds
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className={`text-xl font-bold ${
                        player.totalScore > 0 ? 'text-green-600' :
                        player.totalScore < 0 ? 'text-red-600' : 'text-gray-600'
                      }`}>
                        {player.totalScore > 0 ? '+' : ''}{player.totalScore}
                      </div>
                      <div className="text-xs text-gray-500">Total Score</div>
                    </div>
                  </motion.div>
                ))}
              </div>
            )}
          </motion.div>
        )}

        {activeTab === 'mystats' && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white/95 backdrop-blur rounded-xl p-6 shadow-lg"
          >
            <h2 className="text-xl font-bold text-gray-800 mb-4">Your Statistics</h2>
            {!myStats ? (
              <p className="text-gray-500 text-center py-8">
                No stats yet. Play some games to see your statistics!
              </p>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                <StatCard label="Total Score" value={myStats.totalScore} highlight />
                <StatCard label="Games Played" value={myStats.gamesPlayed} />
                <StatCard label="Rounds Played" value={myStats.roundsPlayed} />
                <StatCard label="Best Round" value={`+${myStats.highestRoundScore}`} color="green" />
                <StatCard label="Worst Round" value={myStats.lowestRoundScore.toString()} color="red" />
                <StatCard label="Derbies Won" value={myStats.derbiesWon} color="gold" />
                <StatCard label="Breaks" value={myStats.breaksAchieved} />
                <StatCard label="Three of a Kind" value={myStats.threeOfAKindCount} color="purple" />
                <StatCard label="Straight Flush" value={myStats.straightFlushCount} color="blue" />
                <StatCard label="Straights" value={myStats.straightCount} color="green" />
              </div>
            )}
          </motion.div>
        )}

        {activeTab === 'history' && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white/95 backdrop-blur rounded-xl p-6 shadow-lg"
          >
            <h2 className="text-xl font-bold text-gray-800 mb-4">Recent Games</h2>
            {recentGames.length === 0 ? (
              <p className="text-gray-500 text-center py-8">No games played yet.</p>
            ) : (
              <div className="space-y-3">
                {recentGames.map((game, index) => (
                  <motion.div
                    key={game.id}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: index * 0.05 }}
                    className="bg-gray-50 rounded-lg p-4"
                  >
                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <div className="font-semibold text-gray-800">
                          Room: {game.roomCode}
                        </div>
                        <div className="text-sm text-gray-500">
                          Hosted by {game.hostName}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-sm font-medium text-gray-700">
                          ${game.betAmount} bet
                        </div>
                        <div className="text-sm text-gray-500">
                          {game.totalRounds} rounds
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {game.playerNames.map((name, i) => (
                        <span
                          key={i}
                          className={`px-2 py-1 rounded-full text-xs ${
                            name === playerName
                              ? 'bg-blue-100 text-blue-700'
                              : 'bg-gray-200 text-gray-600'
                          }`}
                        >
                          {name}
                        </span>
                      ))}
                    </div>
                    <div className="mt-2 text-xs text-gray-400">
                      {new Date(game.startedAt).toLocaleString()}
                    </div>
                  </motion.div>
                ))}
              </div>
            )}
          </motion.div>
        )}
      </div>
    </div>
  );
}

function StatCard({ 
  label, 
  value, 
  color,
  highlight 
}: { 
  label: string; 
  value: string | number;
  color?: 'green' | 'red' | 'gold' | 'purple' | 'blue';
  highlight?: boolean;
}) {
  const colorClasses = {
    green: 'text-green-600',
    red: 'text-red-600',
    gold: 'text-yellow-600',
    purple: 'text-purple-600',
    blue: 'text-blue-600'
  };

  return (
    <div className={`p-4 rounded-lg ${highlight ? 'bg-blue-50 border-2 border-blue-200' : 'bg-gray-50'}`}>
      <div className="text-sm text-gray-500 mb-1">{label}</div>
      <div className={`text-2xl font-bold ${color ? colorClasses[color] : 'text-gray-800'}`}>
        {value}
      </div>
    </div>
  );
}
