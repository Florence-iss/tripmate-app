import { useState } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { getPhoto } from '../api';
import { colors } from '../theme';

/**
 * A place's photo, loaded only when the user taps "Show photo": each photo is a paid Google call, so plans don't
 * load them all up front. The photographer's credit is always shown with the photo (Google's terms).
 */
export function StopPhoto(props: { placeId: string; name: string }) {
  const [photo, setPhoto] = useState<{ photoUrl: string; photoCredit: string | null } | null>(null);
  const [loading, setLoading] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function show() {
    setLoading(true);
    setProblem(null);
    try {
      setPhoto(await getPhoto(props.placeId));
    } catch (e) {
      setProblem(e instanceof Error ? e.message : 'Photo not available right now.');
    } finally {
      setLoading(false);
    }
  }

  if (photo) {
    return (
      <View style={styles.box}>
        <Image
          source={{ uri: photo.photoUrl }}
          style={styles.photo}
          resizeMode="cover"
          accessibilityLabel={`Photo of ${props.name}`}
        />
        {photo.photoCredit ? <Text style={styles.credit}>Photo: {photo.photoCredit}</Text> : null}
      </View>
    );
  }
  return (
    <View style={styles.row}>
      <Pressable onPress={show} disabled={loading} accessibilityRole="button" hitSlop={6}>
        <Text style={styles.link}>📷 Show photo</Text>
      </Pressable>
      {loading ? <ActivityIndicator size="small" /> : null}
      {problem ? <Text style={styles.problem}>{problem}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { marginBottom: 6 },
  photo: { width: '100%', aspectRatio: 4 / 3, borderRadius: 10, backgroundColor: '#E4E7EB' },
  credit: { fontSize: 11, color: '#888', marginTop: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 2, flexWrap: 'wrap' },
  link: { color: colors.link, fontSize: 13, fontWeight: '600' },
  problem: { color: '#888', fontSize: 12 },
});
