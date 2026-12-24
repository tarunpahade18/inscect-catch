import AsyncStorage from '@react-native-async-storage/async-storage';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { CameraScreen } from './src/screens/CameraScreen';
import { colors } from './src/theme';

type Attack = { name: string; power: number };
type Animal = { id: string; name: string; category: string; attacks: Attack[]; photoUrl?: string | null };
type Capture = Animal & { id: string; animalId: string; playerId: string; photoUrl: string; caughtAt: string };
type Player = { id: string; name: string };
type Battle = {
  id: string; challengerId: string; opponentId: string; challengerName: string; opponentName: string;
  challengerCaptureId: string; opponentCaptureId: string | null; challengerAnimal: string;
  opponentAnimal: string | null; status: 'pending' | 'active' | 'finished'; turnPlayerId: string | null;
  challengerPhotoUrl: string; opponentPhotoUrl: string | null;
  challengerHp: number; opponentHp: number; winnerId: string | null; log: string[];
};
type Identification = { animal: Pick<Animal, 'id' | 'name' | 'category'>; captureToken: string };

const API_URL = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, '');
const TOKEN_KEY = 'animal-catch/player-token-v1';

async function api<T>(path: string, token: string | null, body?: object): Promise<T> {
  if (!API_URL) throw new Error('Set EXPO_PUBLIC_API_URL to the game server address.');
  const response = await fetch(`${API_URL}${path}`, {
    method: body ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'The server could not complete the request.');
  return result as T;
}

export default function App() {
  const [token, setToken] = useState<string | null>(null);
  const [player, setPlayer] = useState<Player | null>(null);
  const [profileName, setProfileName] = useState('');
  const [tab, setTab] = useState<'camera' | 'collection' | 'directory' | 'battles'>('camera');
  const [captures, setCaptures] = useState<Capture[]>([]);
  const [animals, setAnimals] = useState<Animal[]>([]);
  const [players, setPlayers] = useState<Player[]>([]);
  const [viewedPlayer, setViewedPlayer] = useState<{ player: Player; captures: Capture[] } | null>(null);
  const [battles, setBattles] = useState<Battle[]>([]);
  const [selectedCaptureId, setSelectedCaptureId] = useState<string | null>(null);
  const [photo, setPhoto] = useState<{ uri: string; base64: string } | null>(null);
  const [identification, setIdentification] = useState<Identification | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void AsyncStorage.getItem(TOKEN_KEY).then(async (saved) => {
      if (saved) {
        try {
          const result = await api<{ player: Player }>('/me', saved);
          setToken(saved);
          setPlayer(result.player);
        } catch (error) {
          setMessage(error instanceof Error ? error.message : 'Could not reach the game server.');
        }
      }
    }).finally(() => setLoading(false));
  }, []);

  const refresh = async (activeToken: string) => {
    const [collection, directory, playerList, battleList] = await Promise.all([
      api<{ captures: Capture[] }>('/captures', activeToken),
      api<{ animals: Animal[] }>('/animals', activeToken),
      api<{ players: Player[] }>('/players', activeToken),
      api<{ battles: Battle[] }>('/battles', activeToken),
    ]);
    setCaptures(collection.captures);
    setAnimals(directory.animals);
    setPlayers(playerList.players);
    setBattles(battleList.battles);
    setSelectedCaptureId((current) => current || collection.captures[0]?.id || null);
  };

  useEffect(() => {
    if (!token) return;
    void refresh(token).catch((error) => setMessage(error.message));
    const timer = setInterval(() => {
      void api<{ battles: Battle[] }>('/battles', token).then((result) => setBattles(result.battles)).catch(() => {});
    }, 5000);
    return () => clearInterval(timer);
  }, [token, tab]);

  const register = async () => {
    setBusy(true);
    try {
      const result = await api<{ player: Player; token: string }>('/players', null, { name: profileName.trim() });
      await AsyncStorage.setItem(TOKEN_KEY, result.token);
      setPlayer(result.player);
      setToken(result.token);
      setMessage('Welcome to the field. Photograph your first animal.');
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Could not create profile.'); }
    finally { setBusy(false); }
  };

  const identify = async (captured: { uri: string; base64: string }) => {
    if (!token) return;
    setPhoto(captured);
    setIdentification(null);
    setBusy(true);
    setMessage('Identifying the animal…');
    try {
      const result = await api<{ animal: Identification['animal'] | null; captureToken?: string; reason?: string }>(
        '/identify', token, { image: captured.base64, mimeType: 'image/jpeg' },
      );
      if (result.animal && result.captureToken) {
        setIdentification({ animal: result.animal, captureToken: result.captureToken });
        setMessage(`Possible match: ${result.animal.name}. Check before saving.`);
      } else setMessage(result.reason || 'No animal could be identified.');
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Identification failed.'); }
    finally { setBusy(false); }
  };

  const saveCapture = async () => {
    if (!token || !photo || !identification) return;
    setBusy(true);
    try {
      await api('/captures', token, { image: photo.base64, captureToken: identification.captureToken });
      await refresh(token);
      setPhoto(null);
      setIdentification(null);
      setMessage(`${identification.animal.name} joined your collection.`);
      setTab('collection');
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Could not save the catch.'); }
    finally { setBusy(false); }
  };

  const battleAction = async (path: string, body: object) => {
    if (!token) return;
    setBusy(true);
    try {
      await api(path, token, body);
      await refresh(token);
      setMessage('Battle updated.');
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Battle action failed.'); }
    finally { setBusy(false); }
  };

  const viewPlayer = async (other: Player) => {
    if (!token) return;
    try {
      const result = await api<{ player: Player; captures: Capture[] }>(`/players/${other.id}`, token);
      setViewedPlayer(result);
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Could not load player.'); }
  };

  const selectedCapture = captures.find((capture) => capture.id === selectedCaptureId);
  const photoSource = (photoUrl: string) => ({ uri: `${API_URL}${photoUrl}`, headers: { Authorization: `Bearer ${token}` } });

  return <SafeAreaProvider><SafeAreaView style={styles.page}>
    <StatusBar style="dark" />
    <View style={styles.header}>
      <Text style={styles.title}>Wildbound</Text>
      <Text style={styles.subtitle}>{player ? `${player.name} · ${captures.length} captures` : 'Capture real animals'}</Text>
    </View>

    {loading ? <ActivityIndicator style={{ flex: 1 }} color={colors.forest} /> : null}
    {!loading && !player ? <View style={styles.profile}>
      <Text style={styles.sectionTitle}>Choose your field name</Text>
      <TextInput style={styles.input} value={profileName} onChangeText={setProfileName} placeholder="Player name" maxLength={32} autoCapitalize="words" />
      <Pressable style={styles.button} onPress={() => void register()} disabled={busy}><Text style={styles.buttonText}>Join the game</Text></Pressable>
      <Text style={styles.help}>Your profile is saved on this device and on the game server.</Text>
    </View> : null}

    {player && tab === 'camera' && !photo ? <CameraScreen onCapture={(captured) => void identify(captured)} /> : null}
    {player && tab === 'camera' && photo ? <ScrollView style={styles.scroll} contentContainerStyle={styles.list}>
      <Image source={{ uri: photo.uri }} style={styles.preview} />
      <Text style={styles.message}>{message}</Text>
      {busy ? <ActivityIndicator color={colors.forest} /> : null}
      {identification ? <View style={styles.card}>
        <Text style={styles.cardTitle}>{identification.animal.name}</Text>
        <Text style={styles.cardMeta}>{identification.animal.category}</Text>
        <Text style={styles.help}>Three attacks will be created if this animal is new to the directory.</Text>
        <Pressable style={styles.button} disabled={busy} onPress={() => void saveCapture()}><Text style={styles.buttonText}>Save this animal</Text></Pressable>
      </View> : null}
      {!busy ? <Pressable style={styles.secondaryButton} onPress={() => { setPhoto(null); setIdentification(null); setMessage(''); }}><Text style={styles.secondaryText}>Retake photo</Text></Pressable> : null}
    </ScrollView> : null}

    {player && tab === 'collection' ? <ScrollView style={styles.scroll} contentContainerStyle={styles.list}>
      <Text style={styles.sectionTitle}>Your animals</Text>
      {captures.length === 0 ? <Text style={styles.help}>Your captured animals will appear here.</Text> : null}
      {captures.map((capture) => <Pressable key={capture.id} style={[styles.card, selectedCaptureId === capture.id && styles.selected]} onPress={() => setSelectedCaptureId(capture.id)}>
        <Image source={photoSource(capture.photoUrl)} style={styles.thumbnail} />
        <View style={{ flex: 1 }}>
          <Text style={styles.cardTitle}>{capture.name}</Text>
          <Text style={styles.cardMeta}>{capture.category} · {new Date(capture.caughtAt).toLocaleDateString()}</Text>
          <Text style={styles.help}>{capture.attacks.map((attack) => attack.name).join(' · ')}</Text>
        </View>
      </Pressable>)}
    </ScrollView> : null}

    {player && tab === 'directory' ? <ScrollView style={styles.scroll} contentContainerStyle={styles.list}>
      <Text style={styles.sectionTitle}>Animal directory</Text>
      {animals.length === 0 ? <Text style={styles.help}>The directory grows when players record new animals.</Text> : null}
      {animals.map((animal) => <View key={animal.id} style={styles.card}>
        {animal.photoUrl ? <Image source={photoSource(animal.photoUrl)} style={styles.thumbnail} /> : null}
        <Text style={styles.cardTitle}>{animal.name}</Text>
        <Text style={styles.cardMeta}>{animal.category}</Text>
        {animal.attacks.map((attack) => <Text key={attack.name} style={styles.attack}>{attack.name} · {attack.power} power</Text>)}
      </View>)}
    </ScrollView> : null}

    {player && tab === 'battles' ? <ScrollView style={styles.scroll} contentContainerStyle={styles.list}>
      <Text style={styles.sectionTitle}>Find players</Text>
      <Text style={styles.help}>Selected fighter: {selectedCapture?.name || 'Capture an animal first'}</Text>
      {players.map((other) => <View key={other.id} style={styles.card}>
        <Text style={styles.cardTitle}>{other.name}</Text>
        <Pressable style={styles.secondaryButton} onPress={() => void viewPlayer(other)}>
          <Text style={styles.secondaryText}>View animals</Text>
        </Pressable>
        <Pressable style={[styles.button, (!selectedCapture || busy) && styles.disabled]} disabled={!selectedCapture || busy}
          onPress={() => void battleAction('/battles', { opponentId: other.id, captureId: selectedCapture!.id })}>
          <Text style={styles.buttonText}>Challenge</Text>
        </Pressable>
      </View>)}
      {viewedPlayer ? <View style={styles.card}>
        <Text style={styles.cardTitle}>{viewedPlayer.player.name}'s animals</Text>
        {viewedPlayer.captures.length === 0 ? <Text style={styles.help}>No captures yet.</Text> : null}
        {viewedPlayer.captures.map((capture) => <View key={capture.id} style={styles.profileAnimal}>
          <Image source={photoSource(capture.photoUrl)} style={styles.battlePhoto} />
          <Text style={styles.attack}>{capture.name}</Text>
        </View>)}
      </View> : null}
      <Text style={styles.sectionTitle}>Battles</Text>
      {battles.map((battle) => {
        const ownCaptureId = battle.challengerId === player.id ? battle.challengerCaptureId : battle.opponentCaptureId;
        const fighter = captures.find((capture) => capture.id === ownCaptureId);
        return <View key={battle.id} style={styles.card}>
          <Text style={styles.cardTitle}>{battle.challengerName} vs {battle.opponentName}</Text>
          <View style={styles.battlePhotos}>
            <Image source={photoSource(battle.challengerPhotoUrl)} style={styles.battlePhoto} />
            {battle.opponentPhotoUrl ? <Image source={photoSource(battle.opponentPhotoUrl)} style={styles.battlePhoto} /> : null}
          </View>
          <Text style={styles.cardMeta}>{battle.challengerAnimal} vs {battle.opponentAnimal || 'awaiting fighter'}</Text>
          <Text style={styles.attack}>{battle.status} · HP {battle.challengerHp} / {battle.opponentHp}</Text>
          {battle.status === 'pending' && battle.opponentId === player.id ? <Pressable style={[styles.button, (!selectedCapture || busy) && styles.disabled]}
            disabled={!selectedCapture || busy} onPress={() => void battleAction(`/battles/${battle.id}/accept`, { captureId: selectedCapture!.id })}>
            <Text style={styles.buttonText}>Accept with {selectedCapture?.name || 'an animal'}</Text>
          </Pressable> : null}
          {battle.status === 'active' && battle.turnPlayerId === player.id && fighter ? fighter.attacks.map((attack, index) =>
            <Pressable key={index} style={styles.attackButton} disabled={busy} onPress={() => void battleAction(`/battles/${battle.id}/attack`, { attackIndex: index })}>
              <Text style={styles.attack}>{attack.name} · {attack.power} power</Text>
            </Pressable>) : null}
          {battle.status === 'finished' ? <Text style={styles.help}>Winner: {battle.winnerId === player.id ? 'You' : battle.winnerId === battle.challengerId ? battle.challengerName : battle.opponentName}</Text> : null}
          {battle.log.slice(-2).map((entry, index) => <Text key={index} style={styles.help}>{entry}</Text>)}
        </View>;
      })}
    </ScrollView> : null}

    {message && !(tab === 'camera' && photo) ? <Text style={styles.banner} onPress={() => setMessage('')}>{message}</Text> : null}
    {player ? <View style={styles.tabs}>
      {(['camera', 'collection', 'directory', 'battles'] as const).map((item) => <Pressable key={item} onPress={() => setTab(item)} style={[styles.tab, tab === item && styles.activeTab]}>
        <Text style={[styles.tabText, tab === item && styles.activeTabText]}>{item === 'camera' ? 'Catch' : item === 'collection' ? 'Mine' : item === 'directory' ? 'Animals' : 'Battle'}</Text>
      </Pressable>)}
    </View> : null}
  </SafeAreaView></SafeAreaProvider>;
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.cream },
  header: { paddingHorizontal: 18, paddingTop: 10, paddingBottom: 8 },
  title: { fontSize: 30, fontWeight: '900', color: colors.forestDark },
  subtitle: { color: colors.muted, fontSize: 14 },
  scroll: { flex: 1 },
  list: { padding: 16, gap: 12, paddingBottom: 30 },
  profile: { flex: 1, padding: 20, justifyContent: 'center', gap: 16 },
  sectionTitle: { fontSize: 24, fontWeight: '900', color: colors.forestDark },
  input: { backgroundColor: '#fff', borderWidth: 1, borderColor: colors.line, borderRadius: 16, padding: 15, fontSize: 17 },
  card: { backgroundColor: '#fff', borderRadius: 20, padding: 15, gap: 8, flexDirection: 'column', borderWidth: 2, borderColor: colors.line },
  selected: { borderColor: colors.gold },
  cardTitle: { fontSize: 20, fontWeight: '800', color: colors.ink },
  cardMeta: { color: colors.muted, textTransform: 'capitalize' },
  thumbnail: { width: '100%', height: 180, borderRadius: 12 },
  battlePhotos: { flexDirection: 'row', gap: 8 },
  profileAnimal: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  battlePhoto: { width: 100, height: 100, borderRadius: 12 },
  preview: { width: '100%', height: 280, borderRadius: 20 },
  message: { fontSize: 16, color: colors.ink, textAlign: 'center' },
  help: { color: colors.muted, fontSize: 14 },
  attack: { color: colors.forestDark, fontSize: 15, fontWeight: '700' },
  attackButton: { backgroundColor: '#e8f2df', borderRadius: 14, padding: 12 },
  button: { backgroundColor: colors.forest, borderRadius: 18, padding: 14, alignItems: 'center' },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '800' },
  disabled: { opacity: 0.45 },
  secondaryButton: { padding: 12, alignItems: 'center' },
  secondaryText: { color: colors.forest, fontWeight: '800' },
  banner: { backgroundColor: '#fff0c0', color: colors.ink, padding: 10, textAlign: 'center' },
  tabs: { flexDirection: 'row', padding: 10, gap: 5, borderTopWidth: 1, borderColor: colors.line },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 12, borderRadius: 14 },
  activeTab: { backgroundColor: colors.forest },
  tabText: { fontWeight: '800', color: colors.forestDark, fontSize: 13 },
  activeTabText: { color: '#fff' },
});
