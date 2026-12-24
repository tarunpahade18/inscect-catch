import { CameraView, useCameraPermissions } from 'expo-camera';
import { useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';
import { colors } from '../theme';

interface Photo {
  uri: string;
  base64: string;
}

interface Props {
  onCapture: (photo: Photo) => void;
}

export function CameraScreen({ onCapture }: Props) {
  const camera = useRef<CameraView>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [ready, setReady] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [target, setTarget] = useState<{ x: number; y: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const capture = async () => {
    if (!ready || !target || capturing) return;
    setCapturing(true);
    setError(null);
    try {
      const picture = await camera.current?.takePictureAsync({ base64: true, quality: 0.65 });
      if (!picture?.base64) throw new Error('Could not capture the photo. Try again.');
      onCapture({ uri: picture.uri, base64: picture.base64 });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Camera capture failed.');
    } finally {
      setCapturing(false);
    }
  };

  if (!permission) return <ActivityIndicator style={styles.loading} size="large" color={colors.forest} />;
  if (!permission.granted) return <View style={styles.permission}>
    <Text style={styles.permissionTitle}>Camera access</Text>
    <Text style={styles.permissionText}>Allow the camera to photograph animals and insects for your collection.</Text>
    <Pressable style={styles.button} onPress={() => void requestPermission()} accessibilityRole="button">
      <Text style={styles.buttonText}>Allow camera</Text>
    </Pressable>
  </View>;

  return <View style={styles.container}>
    <View style={styles.viewfinder}>
      <CameraView ref={camera} style={StyleSheet.absoluteFill} facing="back" onCameraReady={() => setReady(true)} />
      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={(event) => setTarget({ x: event.nativeEvent.locationX, y: event.nativeEvent.locationY })}
        accessibilityRole="button"
        accessibilityLabel="Place animal trap in camera view"
      />
      <View style={styles.topOverlay} pointerEvents="none">
        <Text style={styles.topLabel}>FIELD CAMERA</Text>
        <Text style={styles.hint}>Tap a creature to place your trap</Text>
      </View>
      {target ? <View pointerEvents="none" style={[styles.trap, { left: target.x - 66, top: target.y - 66 }]}>
        <Svg width={132} height={132} viewBox="0 0 132 132">
          <Circle cx="66" cy="66" r="58" fill="rgba(18,51,28,0.16)" stroke="#f5b301" strokeWidth="6" />
          <Circle cx="66" cy="66" r="42" fill="none" stroke="rgba(255,255,255,0.9)" strokeWidth="2" />
          <Circle cx="66" cy="66" r="23" fill="none" stroke="rgba(255,255,255,0.7)" strokeWidth="2" />
          {[32, 49, 66, 83, 100].map((point) => <Line key={`v${point}`} x1={point} y1="18" x2={point} y2="114" stroke="rgba(255,255,255,0.35)" strokeWidth="1" />)}
          {[32, 49, 66, 83, 100].map((point) => <Line key={`h${point}`} x1="18" y1={point} x2="114" y2={point} stroke="rgba(255,255,255,0.35)" strokeWidth="1" />)}
          <Circle cx="66" cy="66" r="5" fill="#f5b301" />
        </Svg>
      </View> : null}
    </View>
    <View style={styles.controls}>
      <Text style={styles.instruction}>{target ? 'Trap placed. Keep it in the ring.' : 'Find an animal or insect and tap it in the viewfinder.'}</Text>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Pressable style={[styles.button, (!target || !ready || capturing) && styles.disabled]} disabled={!target || !ready || capturing} onPress={() => void capture()} accessibilityRole="button">
        <Text style={styles.buttonText}>{capturing ? 'Capturing…' : 'Capture'}</Text>
      </Pressable>
    </View>
  </View>;
}

const styles = StyleSheet.create({
  container: { flex: 1, gap: 12 },
  viewfinder: { flex: 1, minHeight: 300, borderRadius: 28, overflow: 'hidden', backgroundColor: colors.forestDark },
  topOverlay: { position: 'absolute', top: 18, left: 18, right: 18, alignItems: 'center', gap: 4 },
  topLabel: { color: colors.gold, fontSize: 12, fontWeight: '900', letterSpacing: 2 },
  hint: { color: '#fff', fontSize: 15, fontWeight: '800', textShadowColor: '#000', textShadowRadius: 6 },
  trap: { position: 'absolute', width: 132, height: 132 },
  controls: { gap: 10, paddingBottom: 8 },
  instruction: { textAlign: 'center', color: colors.forestDark, fontSize: 15, fontWeight: '700' },
  error: { textAlign: 'center', color: '#aa3c29' },
  button: { backgroundColor: colors.forest, padding: 17, borderRadius: 22, alignItems: 'center' },
  disabled: { opacity: 0.45 },
  buttonText: { color: '#fff', fontWeight: '900', fontSize: 17 },
  loading: { flex: 1 },
  permission: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 16, padding: 20 },
  permissionTitle: { fontSize: 26, fontWeight: '900', color: colors.forestDark },
  permissionText: { fontSize: 16, color: colors.ink, textAlign: 'center' },
});
