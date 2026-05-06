import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { useEffect, useRef, useState } from 'react';
import { Dimensions, PanResponder, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';

const SCREEN_WIDTH = Dimensions.get('window').width;

interface Point { x: number; y: number; }
interface HighscoreEntry { name: string; score: number; }

export default function SnakeGame() {
  const [screen, setScreen] = useState('MENU');
  const [playerName, setPlayerName] = useState('');
  const [score, setScore] = useState(0);
  const [topScores, setTopScores] = useState<HighscoreEntry[]>([]);
  const [isGameOver, setIsGameOver] = useState(false);
  const [isPaused, setIsPaused] = useState(false);

  const [boardSize, setBoardSize] = useState(20);      
  const [startTailLength, setStartTailLength] = useState(5); 
  const [respawnDelay, setRespawnDelay] = useState(10000);   
  const [speed, setSpeed] = useState(150);

  const snakeRef = useRef<Point[]>([]);
  const foodRef = useRef<Point | null>(null);
  const directionRef = useRef<Point>({ x: 0, y: -1 });
  const lastProcessedDir = useRef<Point>({ x: 0, y: -1 });
  const [tick, setTick] = useState(0);

  const PIXEL_SIZE = (SCREEN_WIDTH - 40) / boardSize;

  useEffect(() => { loadTopScores(); }, []);

  const loadTopScores = async () => {
    const saved = await AsyncStorage.getItem('@snake_top_scores');
    if (saved) setTopScores(JSON.parse(saved));
  };

  const updateTopScores = async (newScore: number) => {
    const currentScores = [...topScores];
    currentScores.push({ name: playerName || 'Gracz', score: newScore });
    const updated = currentScores.sort((a, b) => b.score - a.score).slice(0, 5);
    setTopScores(updated);
    await AsyncStorage.setItem('@snake_top_scores', JSON.stringify(updated));
  };

  useEffect(() => {
    let interval: any = null;
    if (screen === 'GAME' && !isGameOver && !isPaused) {
      interval = setInterval(() => {
        const head = snakeRef.current[0];
        if (!head) return;

        const newHead = { x: head.x + directionRef.current.x, y: head.y + directionRef.current.y };
        lastProcessedDir.current = directionRef.current;

        if (newHead.x < 0 || newHead.x >= boardSize || newHead.y < 0 || newHead.y >= boardSize ||
            snakeRef.current.some(s => s.x === newHead.x && s.y === newHead.y)) {
          setIsGameOver(true);
          updateTopScores(score);
          return;
        }

        const newSnake = [newHead, ...snakeRef.current];

        if (foodRef.current && newHead.x === foodRef.current.x && newHead.y === foodRef.current.y) {
          setScore(s => s + 1);
          foodRef.current = null; 
          setTimeout(spawnFood, respawnDelay); 
        } else {
          newSnake.pop();
        }
        snakeRef.current = newSnake;
        setTick(t => t + 1);
      }, speed);
    }
    return () => clearInterval(interval);
  }, [screen, isGameOver, isPaused, score, boardSize, respawnDelay]);

  const spawnFood = () => {
    foodRef.current = { x: Math.floor(Math.random() * boardSize), y: Math.floor(Math.random() * boardSize) };
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderRelease: (e, gs) => {
        if (isPaused) return;
        let newDir = Math.abs(gs.dx) > Math.abs(gs.dy) ? (gs.dx > 0 ? {x:1, y:0} : {x:-1, y:0}) : (gs.dy > 0 ? {x:0, y:1} : {x:0, y:-1});
        if (newDir.x !== -lastProcessedDir.current.x || newDir.y !== -lastProcessedDir.current.y) directionRef.current = newDir;
      }
    })
  ).current;

  const startGame = () => {
    if (!playerName.trim()) return;
    const mid = Math.floor(boardSize / 2);
    snakeRef.current = Array.from({ length: startTailLength }, (_, i) => ({ x: mid, y: mid + i }));
    directionRef.current = { x: 0, y: -1 };
    spawnFood();
    setScore(0);
    setIsGameOver(false);
    setIsPaused(false);
    setScreen('GAME');
  };

  if (screen === 'MENU') {
    return (
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.title}>SNAKE</Text>
        
        <View style={styles.section}>
          <Text style={styles.label}>TWOJE IMIĘ:</Text>
          <TextInput style={styles.input} value={playerName} onChangeText={setPlayerName} placeholder="Wpisz imię..." placeholderTextColor="#555" />
        </View>

        <View style={styles.section}>
          <Text style={styles.label}>PLANSZA: {boardSize}x{boardSize}</Text>
          <View style={styles.row}>
            {[15, 20, 25].map(v => (
              <TouchableOpacity key={v} onPress={() => setBoardSize(v)} style={[styles.opt, boardSize === v && styles.act]}><Text style={styles.optT}>{v}</Text></TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.label}>OGON STARTOWY: {startTailLength}</Text>
          <View style={styles.row}>
            {[3, 5, 8, 10].map(v => (
              <TouchableOpacity key={v} onPress={() => setStartTailLength(v)} style={[styles.opt, startTailLength === v && styles.act]}><Text style={styles.optT}>{v}</Text></TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.label}>RESPAWN OWOCU:</Text>
          <View style={styles.row}>
            {[0, 2000, 5000, 10000].map(v => (
              <TouchableOpacity key={v} onPress={() => setRespawnDelay(v)} style={[styles.opt, respawnDelay === v && styles.act]}><Text style={styles.optT}>{v/1000}s</Text></TouchableOpacity>
            ))}
          </View>
        </View>

        <TouchableOpacity style={styles.startBtn} onPress={startGame}><Text style={styles.startBtnT}>GRAJ</Text></TouchableOpacity>

        <View style={styles.topBoard}>
          <Text style={styles.topTitle}>LISTA REKORDÓW</Text>
          {topScores.map((s, i) => <Text key={i} style={styles.topScore}>{i+1}. {s.name} - {s.score}</Text>)}
          {topScores.length === 0 && <Text style={[styles.topScore, {textAlign: 'center', opacity: 0.5}]}>Brak wyników</Text>}
        </View>
      </ScrollView>
    );
  }

  return (
    <View style={styles.gameContainer} {...panResponder.panHandlers}>
      <View style={styles.hud}>
        <Text style={styles.hudT}>{playerName}: {score}</Text>
        <TouchableOpacity onPress={() => setIsPaused(!isPaused)}><Text style={styles.hudT}>{isPaused ? '▶' : '⏸'}</Text></TouchableOpacity>
      </View>
      <View style={[styles.board, { width: SCREEN_WIDTH - 40, height: SCREEN_WIDTH - 40 }]}>
        {snakeRef.current.map((s, i) => (
          <View key={i} style={[styles.px, { left: s.x * PIXEL_SIZE, top: s.y * PIXEL_SIZE, width: PIXEL_SIZE, height: PIXEL_SIZE, backgroundColor: i === 0 ? '#fff' : '#2ecc71' }]} />
        ))}
        {foodRef.current && <View style={[styles.px, { left: foodRef.current.x * PIXEL_SIZE, top: foodRef.current.y * PIXEL_SIZE, width: PIXEL_SIZE, height: PIXEL_SIZE, backgroundColor: '#e74c3c', borderRadius: 10 }]} />}
      </View>
      {isGameOver && (
        <View style={styles.modal}>
          <Text style={styles.modalT}>KONIEC!</Text>
          <TouchableOpacity style={styles.startBtn} onPress={startGame}><Text style={styles.startBtnT}>PONÓW</Text></TouchableOpacity>
          <TouchableOpacity onPress={() => setScreen('MENU')}><Text style={{color:'#888', marginTop:20, textDecorationLine: 'underline'}}>MENU</Text></TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: 30, backgroundColor: '#121212', alignItems: 'center' },
  gameContainer: { flex: 1, backgroundColor: '#121212', alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 48, fontWeight: 'bold', color: '#2ecc71', marginBottom: 30, textShadowColor: 'rgba(46, 204, 113, 0.5)', textShadowRadius: 10 },
  section: { width: '100%', marginBottom: 20 },
  label: { color: '#888', marginBottom: 10, fontSize: 12, fontWeight: 'bold', letterSpacing: 1 },
  input: { backgroundColor: '#1e1e1e', color: '#fff', padding: 15, borderRadius: 10, borderWidth: 1, borderColor: '#333', fontSize: 16 },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  opt: { backgroundColor: '#1e1e1e', padding: 10, borderRadius: 8, minWidth: 60, alignItems: 'center', borderWidth: 1, borderColor: '#333' },
  act: { backgroundColor: '#2ecc71', borderColor: '#2ecc71' },
  optT: { color: '#fff', fontWeight: 'bold' },
  startBtn: { backgroundColor: '#2ecc71', paddingVertical: 15, paddingHorizontal: 60, borderRadius: 30, marginTop: 10, elevation: 5 },
  startBtnT: { color: '#000', fontWeight: 'bold', fontSize: 20 },
  topBoard: { marginTop: 40, width: '100%', backgroundColor: '#1e1e1e', padding: 20, borderRadius: 15, borderWidth: 1, borderColor: '#333' },
  topTitle: { color: '#f1c40f', fontWeight: 'bold', marginBottom: 15, textAlign: 'center', fontSize: 16 },
  topScore: { color: '#fff', marginVertical: 4, fontSize: 16 },
  hud: { width: SCREEN_WIDTH - 40, flexDirection: 'row', justifyContent: 'space-between', marginBottom: 20 },
  hudT: { color: '#fff', fontSize: 22, fontWeight: 'bold' },
  board: { backgroundColor: '#1a1a1a', borderWidth: 3, borderColor: '#2ecc71', position: 'relative', borderRadius: 4 },
  px: { position: 'absolute', borderWidth: 1, borderColor: '#1a1a1a' },
  modal: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.95)', justifyContent: 'center', alignItems: 'center', zIndex: 100 },
  modalT: { color: '#e74c3c', fontSize: 48, fontWeight: 'bold', marginBottom: 20 }
});