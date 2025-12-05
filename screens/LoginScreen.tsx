import React, { useState, useLayoutEffect, useEffect } from "react";
import { SafeAreaView, View, Text, TextInput, StyleSheet, Alert, TouchableOpacity, Platform, ToastAndroid } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { RootStackParamList } from "../App";
import firebaseHelpers from '../firebase.ts';
import { verifyLocalUser, getEmailForLocalUser, getUsernameByEmail } from '../mmkvStorage';

type Props = NativeStackScreenProps<RootStackParamList, "Login">;

export default function LoginScreen({ navigation, route }: Props) {
  useLayoutEffect(() => {
    navigation.setOptions({ headerTitle: 'Ruang Yapping', headerStyle: { backgroundColor: '#fff0f6' }, headerTintColor: '#ff2d95' });
  }, [navigation]);
  
  const [username, setUsername] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  // Login screen uses username + password for local auth.

  const handleLogin = async () => {
    if (!username || !password) return Alert.alert('Isi email dan password');

    const uname = username.trim();

    // Require Firebase login (no local credential storage). Resolve email by username via Firestore mapping if needed.
    try {
      const hasFirebaseLogin = typeof firebaseHelpers?.loginWithEmail === 'function';
      if (!hasFirebaseLogin) return Alert.alert('Login gagal', 'Firebase authentication tidak tersedia');

      let emailToUse = '';
      if (uname.includes('@')) {
        emailToUse = uname;
      } else {
        // try to resolve username -> email via Firestore
        try {
          if (typeof firebaseHelpers?.getEmailByUsernameRemote === 'function') {
            const resolved = await firebaseHelpers.getEmailByUsernameRemote(uname);
            if (resolved) emailToUse = resolved;
          }
        } catch (e) {
          // ignore
        }
        if (!emailToUse) {
          // fallback: try local mapping
          try {
            const localEmail = getEmailForLocalUser(uname);
            if (localEmail) emailToUse = localEmail;
          } catch (e) {}
          if (!emailToUse) return Alert.alert('Login gagal', 'Tidak ditemukan mapping username→email. Silakan login menggunakan email.');
        }
      }

      // Validate email format before calling Firebase
      const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailToUse);
      if (!emailValid) return Alert.alert('Email tidak valid', 'Masukkan alamat email yang benar.');

      // attempt firebase login
      try {
        await firebaseHelpers.loginWithEmail(emailToUse, password);
      } catch (fbErr: any) {
        const code = fbErr?.code || '';
        const msg = (fbErr && (fbErr.code || fbErr.message)) ? `${fbErr.code || ''} ${fbErr.message || ''}`.trim() : String(fbErr);
        // If firebase login fails and username was used, try local username-password verify
        try {
          if (!uname.includes('@') && verifyLocalUser(uname, password)) {
            navigation.navigate('Chat', { name: uname });
            return;
          }
        } catch (e) {}

        // Provide helpful actions for common auth errors
        if (code.includes('wrong-password') || code.includes('invalid-credential') || code.includes('invalid-credential') || code.includes('invalid-password')) {
          Alert.alert('Login gagal', 'Email atau password salah.', [
            { text: 'Batal', style: 'cancel' },
            { text: 'Reset Password', onPress: async () => {
                try {
                  const resetFn = (firebaseHelpers && firebaseHelpers.sendPasswordReset) ? firebaseHelpers.sendPasswordReset : undefined;
                  if (typeof resetFn === 'function') {
                    await resetFn(emailToUse);
                    Alert.alert('Link reset terkirim', 'Periksa email Anda untuk mengatur ulang password.');
                  } else {
                    Alert.alert('Tidak tersedia', 'Fitur reset password tidak tersedia.');
                  }
                } catch (e) {
                  Alert.alert('Gagal', String(e));
                }
              }
            }
          ]);
          return;
        }

        return Alert.alert('Login Firebase gagal', msg);
      }

      // derive username to display in chat
      let chatName = '';
      try {
        if (typeof firebaseHelpers?.getUsernameByEmailRemote === 'function') {
          const remote = await firebaseHelpers.getUsernameByEmailRemote(emailToUse);
          if (remote) chatName = remote;
        }
      } catch (e) {}
      if (!chatName) {
        // try local reverse lookup
        try {
          const local = getUsernameByEmail ? getUsernameByEmail(emailToUse) : null;
          if (local) chatName = local;
        } catch (e) {}
      }
      if (!chatName) chatName = emailToUse.split('@')[0];
      navigation.navigate('Chat', { name: chatName });
      return;
    } catch (e: any) {
      Alert.alert('Login gagal', e?.message || String(e));
    }
  };

  // Prefill email and show a small toast/alert when navigated from Register
  useEffect(() => {
    try {
      const params = (route && (route.params as any)) || {};
      const prefill = params.prefillEmail;
      const toast = params.toastMessage;
      if (prefill && typeof prefill === 'string') {
        setUsername(prefill);
      }
      if (toast && typeof toast === 'string') {
        try {
          if (Platform.OS === 'android' && ToastAndroid && typeof ToastAndroid.show === 'function') {
            ToastAndroid.show(toast, ToastAndroid.SHORT);
          } else {
            // fallback for iOS or other platforms: small alert
            Alert.alert('', toast);
          }
        } catch (e) {
          // ignore toast errors
        }
      }
    } catch (e) {
      // ignore
    }
  }, [route]);

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        <View style={styles.card}>
          <Text style={styles.title}>Masuk</Text>

          <TextInput
            style={styles.input}
            placeholder="Email"
            placeholderTextColor="#9aaed8"
            value={username}
            onChangeText={setUsername}
            keyboardType="email-address"
            autoCapitalize="none"
          />

          <TextInput
            style={styles.input}
            placeholder="Password"
            placeholderTextColor="#9aaed8"
            secureTextEntry
            value={password}
            onChangeText={setPassword}
          />

          <TouchableOpacity style={styles.primaryBtn} onPress={handleLogin} activeOpacity={0.85}>
            <Text style={styles.primaryBtnText}>Login</Text>
          </TouchableOpacity>

          <View style={{ height: 10 }} />
          <Text style={styles.footerText}>
            Belum punya akun? <Text style={styles.link} onPress={() => navigation.navigate('Register')}>Daftar</Text>
          </Text>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#fff0f6' },
  container: { flex: 1, justifyContent: 'center', padding: 20 },
  card: {
    backgroundColor: '#fff',
    padding: 22,
    borderRadius: 16,
    elevation: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
  },
  title: { fontSize: 24, textAlign: 'center', marginBottom: 18, fontWeight: '700', color: '#ff2d95' },
  input: {
    borderWidth: 1,
    borderColor: '#e6f0ff',
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 12,
    marginBottom: 12,
    backgroundColor: '#fbfdff',
    color: '#1a2b4a',
  },
  primaryBtn: {
    backgroundColor: '#ff2d95',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  primaryBtnText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  footerText: { textAlign: 'center', marginTop: 14, color: '#6b81a8' },
  link: { color: '#ff2d95', fontWeight: '600' },
});