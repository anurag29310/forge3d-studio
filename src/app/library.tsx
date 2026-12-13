import React, { useMemo, useState } from 'react';
import {
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

import { COLORS } from '@/constants/theme';
import { useApp } from '@/context/AppContext';
import { Model3DRecord } from '@/types/models';

export default function LibraryVaultScreen() {
  const router = useRouter();
  const { models, activeModelId, setActiveModelId, renameModel, deleteModel } = useApp();

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'photo' | 'text'>('all');
  const [editingModel, setEditingModel] = useState<Model3DRecord | null>(null);
  const [draftName, setDraftName] = useState('');

  const filtered = useMemo(() => {
    return models.filter((m) => {
      if (filter === 'photo' && m.sourceType === 'text') return false;
      if (filter === 'text' && m.sourceType !== 'text') return false;
      if (query.trim()) {
        const q = query.trim().toLowerCase();
        return (
          m.name.toLowerCase().includes(q) ||
          (m.prompt && m.prompt.toLowerCase().includes(q)) ||
          m.reconstructionMode.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [models, filter, query]);

  const handleOpenIn3D = (item: Model3DRecord) => {
    setActiveModelId(item.id);
    router.push('/studio');
  };

  const handleSaveRename = async () => {
    if (editingModel && draftName.trim()) {
      await renameModel(editingModel.id, draftName);
    }
    setEditingModel(null);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>My 3D Vault</Text>
          <Text style={styles.subtitle}>{models.length} saved 3D models in your studio</Text>
        </View>
        <Pressable style={styles.newScanBtn} onPress={() => router.push('/camera')}>
          <Ionicons name="add" size={18} color="#0F172A" />
          <Text style={styles.newScanBtnText}>New Scan</Text>
        </Pressable>
      </View>

      {/* Search + Filter */}
      <View style={styles.controlsWrap}>
        <View style={styles.searchBox}>
          <Ionicons name="search-outline" size={17} color={COLORS.textMuted} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search saved 3D models..."
            placeholderTextColor={COLORS.textMuted}
            value={query}
            onChangeText={setQuery}
          />
          {query.length > 0 && (
            <Pressable onPress={() => setQuery('')}>
              <Ionicons name="close-circle" size={17} color={COLORS.textMuted} />
            </Pressable>
          )}
        </View>

        <View style={styles.filterRow}>
          {(
            [
              { id: 'all', label: 'All Models' },
              { id: 'photo', label: 'Camera / Photo' },
              { id: 'text', label: 'Text-to-3D' },
            ] as const
          ).map((f) => (
            <Pressable
              key={f.id}
              style={[styles.filterChip, filter === f.id && styles.filterChipActive]}
              onPress={() => setFilter(f.id)}
            >
              <Text
                style={[styles.filterChipText, filter === f.id && styles.filterChipTextActive]}
              >
                {f.label}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.listContent}>
        {filtered.length === 0 ? (
          <View style={styles.emptyBox}>
            <Ionicons name="layers-outline" size={44} color={COLORS.textMuted} />
            <Text style={styles.emptyTitle}>No matching 3D models</Text>
            <Text style={styles.emptySub}>
              Capture a picture with the Camera or type a description on the Create tab!
            </Text>
          </View>
        ) : (
          filtered.map((item) => {
            const isCurrent = item.id === activeModelId;
            return (
              <View
                key={item.id}
                style={[styles.modelCard, isCurrent && styles.modelCardActive]}
              >
                <Pressable style={styles.thumbBox} onPress={() => handleOpenIn3D(item)}>
                  {item.imageDataUri ? (
                    <Image source={{ uri: item.imageDataUri }} style={styles.thumbImg} />
                  ) : (
                    <LinearGradient
                      colors={['#1E293B', '#0F172A']}
                      style={styles.thumbPlaceholder}
                    >
                      <Ionicons name="cube" size={32} color={COLORS.accent} />
                    </LinearGradient>
                  )}
                </Pressable>

                <View style={styles.cardBody}>
                  <View style={styles.cardTopRow}>
                    <Text style={styles.modelTitle} numberOfLines={1}>
                      {item.name}
                    </Text>
                    {isCurrent && (
                      <View style={styles.activeTag}>
                        <Text style={styles.activeTagText}>ACTIVE</Text>
                      </View>
                    )}
                  </View>

                  <Text style={styles.metaLine}>
                    {item.sourceType === 'text' ? 'Text-to-3D' : 'Photo Scan'} •{' '}
                    {item.reconstructionMode.toUpperCase()} •{' '}
                    {item.stats.triangles > 0
                      ? `${item.stats.triangles.toLocaleString()} tris`
                      : item.quality.toUpperCase()}
                  </Text>

                  <View style={styles.actionsRow}>
                    <Pressable
                      style={styles.openBtn}
                      onPress={() => handleOpenIn3D(item)}
                    >
                      <Ionicons name="cube-outline" size={14} color={COLORS.white} />
                      <Text style={styles.openBtnText}>Open 3D</Text>
                    </Pressable>

                    <Pressable
                      style={styles.iconActionBtn}
                      onPress={() => {
                        setEditingModel(item);
                        setDraftName(item.name);
                      }}
                    >
                      <Ionicons name="pencil-outline" size={15} color={COLORS.textSecondary} />
                    </Pressable>

                    <Pressable
                      style={styles.iconActionBtn}
                      onPress={() => deleteModel(item.id)}
                    >
                      <Ionicons name="trash-outline" size={15} color={COLORS.danger} />
                    </Pressable>
                  </View>
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      {/* Rename Modal */}
      <Modal
        visible={Boolean(editingModel)}
        transparent
        animationType="fade"
        onRequestClose={() => setEditingModel(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.renameSheet}>
            <Text style={styles.renameTitle}>Rename 3D Model</Text>
            <TextInput
              style={styles.renameInput}
              value={draftName}
              onChangeText={setDraftName}
              autoFocus
            />
            <View style={styles.renameBtnRow}>
              <Pressable style={styles.cancelBtn} onPress={() => setEditingModel(null)}>
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </Pressable>
              <Pressable style={styles.saveBtn} onPress={handleSaveRename}>
                <Text style={styles.saveBtnText}>Save Name</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 12,
  },
  title: {
    color: COLORS.text,
    fontSize: 22,
    fontWeight: '800',
  },
  subtitle: {
    color: COLORS.textSecondary,
    fontSize: 12.5,
    marginTop: 2,
  },
  newScanBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.accent,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999,
  },
  newScanBtnText: {
    color: '#0F172A',
    fontWeight: '800',
    fontSize: 12.5,
  },
  controlsWrap: {
    paddingHorizontal: 18,
    gap: 10,
    marginBottom: 10,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 42,
  },
  searchInput: {
    flex: 1,
    color: COLORS.text,
    fontSize: 13.5,
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
  },
  filterChip: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 9,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  filterChipActive: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primarySoft,
  },
  filterChipText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '700',
  },
  filterChipTextActive: {
    color: COLORS.white,
  },
  listContent: {
    padding: 18,
    paddingTop: 6,
    paddingBottom: 32,
    gap: 12,
  },
  emptyBox: {
    alignItems: 'center',
    paddingVertical: 48,
    gap: 8,
  },
  emptyTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '700',
  },
  emptySub: {
    color: COLORS.textSecondary,
    fontSize: 13,
    textAlign: 'center',
    maxWidth: 280,
  },
  modelCard: {
    flexDirection: 'row',
    gap: 12,
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 11,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  modelCardActive: {
    borderColor: COLORS.accent,
  },
  thumbBox: {
    width: 84,
    height: 84,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: COLORS.bgElevated,
  },
  thumbImg: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  thumbPlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardBody: {
    flex: 1,
    justifyContent: 'space-between',
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  modelTitle: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: '800',
    flex: 1,
  },
  activeTag: {
    backgroundColor: COLORS.accentSoft,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  activeTagText: {
    color: COLORS.accent,
    fontSize: 9.5,
    fontWeight: '800',
  },
  metaLine: {
    color: COLORS.textSecondary,
    fontSize: 11.5,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  openBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.primary,
    paddingVertical: 7,
    borderRadius: 9,
  },
  openBtnText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: '700',
  },
  iconActionBtn: {
    width: 34,
    height: 32,
    borderRadius: 9,
    backgroundColor: COLORS.bgElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.78)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  renameSheet: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: COLORS.card,
    borderRadius: 18,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    gap: 12,
  },
  renameTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '800',
  },
  renameInput: {
    backgroundColor: COLORS.bgElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: COLORS.text,
    fontSize: 14,
  },
  renameBtnRow: {
    flexDirection: 'row',
    gap: 10,
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: COLORS.bgElevated,
    alignItems: 'center',
  },
  cancelBtnText: {
    color: COLORS.textSecondary,
    fontWeight: '700',
  },
  saveBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
  },
  saveBtnText: {
    color: COLORS.white,
    fontWeight: '700',
  },
});
