import { useState, useEffect } from "react";
import { useCardGame } from "./lib/stores/useCardGame";
import { MainMenu } from "./components/game/MainMenu";
import { Lobby } from "./components/game/Lobby";
import { GameScreen } from "./components/game/GameScreen";
import { ResultsScreen } from "./components/game/ResultsScreen";
import "@fontsource/inter";

type Screen = 'menu' | 'lobby' | 'game' | 'results';

function App() {
  const { gameState, disconnect } = useCardGame();
  const [screen, setScreen] = useState<Screen>('menu');

  useEffect(() => {
    if (!gameState) {
      setScreen('menu');
      return;
    }

    switch (gameState.phase) {
      case 'lobby':
        setScreen('lobby');
        break;
      case 'dealing':
      case 'arranging':
        setScreen('game');
        break;
      case 'results':
        setScreen('results');
        break;
    }
  }, [gameState?.phase]);

  const handleBack = () => {
    disconnect();
    setScreen('menu');
  };

  return (
    <div style={{ width: '100vw', height: '100vh', position: 'relative', overflow: 'hidden' }}>
      {screen === 'menu' && (
        <MainMenu onEnterLobby={() => setScreen('lobby')} />
      )}
      
      {screen === 'lobby' && (
        <Lobby onBack={handleBack} />
      )}
      
      {screen === 'game' && (
        <GameScreen />
      )}
      
      {screen === 'results' && (
        <ResultsScreen />
      )}
    </div>
  );
}

export default App;
