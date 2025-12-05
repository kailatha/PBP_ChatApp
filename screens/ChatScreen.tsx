import React, { useEffect, useState, useLayoutEffect } from "react";
import {
  View,
  Text,
  TextInput,
  FlatList,
  StyleSheet,
  Image,
  Alert,
  SafeAreaView,
  KeyboardAvoidingView,
  Platform,
  TouchableOpacity,
} from "react-native";
import { signOutUser, uploadImageToStorage, auth } from '../firebase.ts';
import { clearUserCredentials } from '../mmkvStorage';
// Firestore was removed; chat uses local cache only in this simplified build.
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { RootStackParamList } from "../App";
import { getCachedMessages, saveCachedMessages } from '../mmkvStorage';
import { launchImageLibrary } from 'react-native-image-picker';

type MessageType = {
  id: string;
  text?: string;
  userId?: string | null;
  user?: string;
  imageUrl?: string;
  createdAt: { seconds: number; nanoseconds: number } | null;
  replyTo?: { id: string; user: string; text?: string } | null;
};

type Props = NativeStackScreenProps<RootStackParamList, "Chat">;

export default function ChatScreen({ route, navigation }: Props) {
  const { name } = route.params;
  const listRef = React.useRef<FlatList<any> | null>(null);

  // Place Logout button in header (top-right)
  useLayoutEffect(() => {
    navigation.setOptions({ headerTitle: 'Ruang Yapping', headerStyle: { backgroundColor: '#fff0f6' }, headerTintColor: '#ff2d95',
      headerRight: () => (
        <TouchableOpacity
          onPress={() => {
            Alert.alert(
              'Konfirmasi Logout',
              'Yakin ingin logout?',
              [
                { text: 'Batal', style: 'cancel' },
                {
                  text: 'Logout',
                  style: 'destructive',
                  onPress: async () => {
                    try {
                      await signOutUser();
                    } catch (e) {
                      // ignore
                    }
                    try { clearUserCredentials(); } catch (e) {}
                    navigation.navigate('Login');
                  },
                },
              ],
              { cancelable: true }
            );
          }}
          style={{ paddingHorizontal: 12 }}
          activeOpacity={0.7}
        >
          <Text style={{ color: '#ff2d95', fontWeight: '600' }}>Logout</Text>
        </TouchableOpacity>
      ),
    });
  }, [navigation]);

  const [message, setMessage] = useState<string>("");
  const [messages, setMessages] = useState<MessageType[]>(() => getCachedMessages());
  const [sending, setSending] = useState<boolean>(false);
  const sendingRef = React.useRef(false);
  const localPendingRef = React.useRef<MessageType[]>([]);

  useEffect(() => {
    // Firestore removed — use cached/local messages only.
    // Messages are initialized from `getCachedMessages()` above; no live subscription available.
    return () => {};
  }, []);

  // Persist messages whenever they change to ensure history is saved locally
  useEffect(() => {
    try {
      saveCachedMessages(messages);
    } catch (e) {
      // ignore
    }
  }, [messages]);

  const sendMessage = async (imageUrl?: string) => {
    const trimmed = message.trim();
    if (!trimmed && !imageUrl) return;

    if (sendingRef.current) return;

    const temp: MessageType = {
      id: `local-${Date.now()}`,
      text: trimmed || undefined,
      user: name,
      userId: auth?.currentUser?.uid ?? null,
      imageUrl: imageUrl || undefined,
      createdAt: { seconds: Math.floor(Date.now() / 1000), nanoseconds: 0 },
    };

    // add to local messages and persist
    setMessages((prev) => {
      const next = [...prev, temp];
      try { saveCachedMessages(next); } catch (e) { /* ignore */ }
      return next;
    });
    setMessage('');

    sendingRef.current = true;
    setSending(true);
    // no server roundtrip in this simplified build
    sendingRef.current = false;
    setSending(false);
  };

  const pickAndUploadImage = async () => {
    try {
      const res = await launchImageLibrary({ mediaType: 'photo', quality: 0.8, includeBase64: true });
      if (res.assets && res.assets.length > 0) {
        const asset = res.assets[0];
        if (!asset.uri) return;
          const filename = `images/${Date.now()}_${asset.fileName || 'img'}`;
          // Store image locally: prefer writing base64 to a file in cache directory
          try {
            // eslint-disable-next-line @typescript-eslint/no-var-requires
            const RNFS = require('react-native-fs');
            if (asset.base64 && RNFS && RNFS.CachesDirectoryPath) {
              const tmpPath = `${RNFS.CachesDirectoryPath}/chat_img_${Date.now()}.jpg`;
              try {
                await RNFS.writeFile(tmpPath, asset.base64, 'base64');
                const localUri = `file://${tmpPath}`;
                await sendMessage(localUri);
                return;
              } catch (writeErr) {
                // failed to write file; fall through to other logic
                // eslint-disable-next-line no-console
                console.debug('[Chat] writeFile failed, falling back to uri', writeErr);
              }
            }
          } catch (e) {
            // RNFS not installed or other error — ignore and fall back to saving asset.uri
          }
          // By user preference we store images locally only (no server upload).
          // If we reach here (no base64->file was created), just save the asset.uri.
          await sendMessage(asset.uri);
      }
    } catch (e: any) {
      Alert.alert('Upload gagal', e?.message || String(e));
    }
  };

  const renderItem = ({ item }: { item: MessageType }) => (
    <View style={{ marginVertical: 8, flexDirection: item.user === name ? 'row-reverse' : 'row', alignItems: 'flex-end' }}>
      <View style={styles.avatar}><Text style={{ color: '#fff', fontWeight: '700' }}>{item.user?.[0]?.toUpperCase() ?? '?'}</Text></View>

      <View style={[styles.msgBox, item.user === name ? styles.myMsg : styles.otherMsg]}>
        <Text style={styles.sender}>{item.user}</Text>
        {item.text ? (
          <Text style={[styles.msgText, item.id?.toString().startsWith('temp-') ? { opacity: 0.85 } : {}]}>{item.text}</Text>
        ) : item.imageUrl ? (
          <Text style={styles.msgText}><Text style={{ fontStyle: 'italic' }}>Gambar</Text></Text>
        ) : (
          <Text style={styles.msgText}><Text style={{ fontStyle: 'italic' }}>Pesan kosong</Text></Text>
        )}

        {item.imageUrl ? (
          <Image source={{ uri: item.imageUrl }} style={{ width: 220, height: 220, marginTop: 8, borderRadius: 12 }} />
        ) : null}

        {item.id?.toString().startsWith('temp-') ? <Text style={styles.msgBoxTime}>Mengirim...</Text> : null}
      </View>
    </View>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#fff0f6' }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.container}>
          <FlatList
            ref={(r) => { listRef.current = r; }}
            data={messages}
            keyExtractor={(item) => item.id}
            renderItem={renderItem}
            contentContainerStyle={{ padding: 12, paddingBottom: 24 }}
            onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
          />

          <View style={styles.bottomRow}>
            <TouchableOpacity style={styles.imageBtn} onPress={pickAndUploadImage}>
              <Text style={styles.imageBtnText}>📷</Text>
            </TouchableOpacity>

            <TextInput
              style={styles.input}
              placeholder="Ketik pesan..."
              value={message}
              onChangeText={setMessage}
              editable={!sending}
              multiline
            />

            <TouchableOpacity
              style={[styles.sendBtn, sending ? styles.sendBtnDisabled : null]}
              onPress={() => sendMessage()}
              disabled={sending}
            >
              <Text style={styles.sendBtnText}>{sending ? 'Mengirim...' : 'Kirim'}</Text>
            </TouchableOpacity>
          </View>

        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  msgBox: {
    padding: 10,
    marginVertical: 6,
    borderRadius: 6,
    maxWidth: "80%",
  },
  myMsg: {
    backgroundColor: "#ffd6ea",
    alignSelf: "flex-end",
  },
  otherMsg: {
    backgroundColor: "#fff5f8",
    alignSelf: "flex-start",
  },
  sender: {
    fontWeight: "bold",
    marginBottom: 2,
    fontSize: 12,
  },
  inputRow: {
    flexDirection: "row",
    padding: 10,
    borderTopWidth: 1,
    borderColor: "#ccc",
  },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 120,
    borderWidth: 1,
    borderColor: '#e1eef8',
    marginRight: 10,
    padding: 10,
    borderRadius: 12,
    backgroundColor: '#fff',
  },
  replyPreview: {
    padding: 6,
    backgroundColor: '#f5f5f5',
    borderLeftWidth: 3,
    borderLeftColor: '#ccc',
    marginBottom: 6,
  },
  replyingBar: {
    padding: 8,
    backgroundColor: '#fafafa',
    borderTopWidth: 1,
    borderColor: '#eee',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  container: { flex: 1 },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    padding: 10,
    borderTopWidth: 1,
    borderColor: '#fde6f0',
    backgroundColor: '#fff0f6',
  },
  imageBtn: {
    width: 44,
    height: 44,
    borderRadius: 8,
    backgroundColor: '#fff0f6',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
  },
  imageBtnText: { fontSize: 20 },
  sendBtn: {
    minWidth: 72,
    paddingVertical: 10,
    paddingHorizontal: 12,
    backgroundColor: '#ff2d95',
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sendBtnDisabled: { backgroundColor: '#ff9fcf' },
  sendBtnText: { color: '#fff', fontWeight: '600' },
  msgBoxTime: { fontSize: 10, color: '#666', marginTop: 6 },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#ff2d95',
    justifyContent: 'center',
    alignItems: 'center',
  },
  msgText: { fontSize: 14, color: '#111', marginTop: 4 },
});