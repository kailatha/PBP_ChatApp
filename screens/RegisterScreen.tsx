import React, { useState } from 'react';
import { SafeAreaView, View, Text, TextInput, StyleSheet, Alert, TouchableOpacity } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../App';
import firebaseHelpers, { registerWithEmail as namedRegisterWithEmail, saveUsernameMapping as namedSaveUsernameMapping } from '../firebase.ts';
import { registerLocalUser } from '../mmkvStorage';

type Props = NativeStackScreenProps<RootStackParamList, 'Register'>;

export default function RegisterScreen({ navigation }: Props) {
  const [username, setUsername] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [confirmPassword, setConfirmPassword] = useState<string>('');
  const [email, setEmail] = useState<string>('');

  const handleRegister = async () => {
    if (!username || !email || !password || !confirmPassword) return Alert.alert('Isi username, email, dan password');
    // basic email format check
    const emailTrim = email.trim();
    const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailTrim);
    if (!emailValid) return Alert.alert('Masukkan email yang valid');
    if (password !== confirmPassword) return Alert.alert('Password dan konfirmasi tidak cocok');

    try {
      // Create a robust register function by checking multiple import shapes and runtime require
      let registerFn: any = null;
      try {
        // default object export
        if (firebaseHelpers && typeof firebaseHelpers.registerWithEmail === 'function') registerFn = firebaseHelpers.registerWithEmail;
        // named import
        if (!registerFn && typeof namedRegisterWithEmail === 'function') registerFn = namedRegisterWithEmail;
        // runtime require fallback (CommonJS interop differences)
        if (!registerFn) {
          try {
            // eslint-disable-next-line @typescript-eslint/no-var-requires
            const runtimeMod = require('../firebase');
            // log module keys to help debug
            try { console.debug('[Register] runtime firebase module keys=', Object.keys(runtimeMod || {})); } catch (e) {}
            if (runtimeMod) {
              if (typeof runtimeMod.registerWithEmail === 'function') registerFn = runtimeMod.registerWithEmail;
              if (!registerFn && typeof runtimeMod.default?.registerWithEmail === 'function') registerFn = runtimeMod.default.registerWithEmail;
            }
          } catch (e) {
            // ignore require errors here
          }
        }

        const hasFirebaseRegister = typeof registerFn === 'function';
        // debug: report whether firebase helper exists and fallback named export
        try { console.debug('[Register] hasFirebaseRegister=', hasFirebaseRegister, 'defaultHas=', typeof firebaseHelpers?.registerWithEmail === 'function', 'namedHas=', typeof namedRegisterWithEmail === 'function'); } catch (e) {}
        if (!hasFirebaseRegister) {
            try { Alert.alert('Catatan', 'Firebase helper tidak tersedia — tidak dapat melakukan registrasi. Pastikan koneksi dan konfigurasi Firebase.'); } catch (e) {}
            return;
          }
      } catch (e) {
        // ensure registerFn remains null on unexpected errors
        registerFn = null;
      }
      const storeEmail = emailTrim;

      // If Firebase is available, register the account server-side first.
      if (typeof registerFn === 'function') {
        try {
          const cred = await registerFn(storeEmail, password);
          // Registration successful — go straight to Login and prefill email
          try {
            navigation.navigate('Login', { prefillEmail: storeEmail, toastMessage: 'Registrasi berhasil — silakan masuk' });
          } catch (e) {}
          // eslint-disable-next-line no-console
          console.debug('[Register] firebase createUser result=', { uid: cred.user?.uid, email: cred.user?.email, storeEmail });
          try { console.debug('[Register] firebase auth currentUser=', firebaseHelpers?.auth?.currentUser); } catch (e) {}

          // Save mapping to Firestore if available so username->email is visible across devices
          try {
            const saveMapFn = (firebaseHelpers && firebaseHelpers.saveUsernameMapping) ? firebaseHelpers.saveUsernameMapping : namedSaveUsernameMapping;
            if (typeof saveMapFn === 'function') {
              try {
                await saveMapFn(username.trim(), storeEmail);
                // eslint-disable-next-line no-console
                console.debug('[Register] saved username mapping to Firestore', username.trim(), storeEmail);
              } catch (e) {
                // ignore errors writing mapping
              }
            }
          } catch (e) {}

          // Do NOT auto-login; navigate to Login
          return;
        } catch (fbErr: any) {
          // include code and message for diagnosis
          const code = fbErr?.code || '';
          const msg = (fbErr && (fbErr.code || fbErr.message)) ? `${fbErr.code || ''} ${fbErr.message || ''}`.trim() : String(fbErr);
          // if email already in use, offer actions: login / reset password / change email
          if (code === 'auth/email-already-in-use' || (typeof msg === 'string' && msg.includes('email-already-in-use'))) {
            // If the email is already in use, navigate straight to Login (no dialog)
            try {
              console.debug('[Register] email already in use — redirecting to Login for existing user', storeEmail);
              navigation.navigate('Login', { prefillEmail: storeEmail, toastMessage: 'Email sudah terdaftar — silakan masuk' });
            } catch (e) {
              // ignore navigation error
            }
            return;
          }

          Alert.alert('Registrasi Firebase gagal', msg);
          // debug log
          // eslint-disable-next-line no-console
          console.debug('[Register] firebase register error', fbErr);
          return;
        }
      }

      // If Firebase helpers weren't available, fall back to a local username-password store
      try {
        registerLocalUser(username.trim(), password, storeEmail);
        try {
          navigation.navigate('Login', { prefillEmail: storeEmail, toastMessage: 'Registrasi lokal berhasil — silakan masuk' });
        } catch (e) {}
        return;
      } catch (localErr: any) {
        const msg = (localErr && localErr.message) ? localErr.message : String(localErr);
        Alert.alert('Registrasi gagal', msg);
        return;
      }
    } catch (e: any) {
      Alert.alert('Registrasi gagal', e?.message || String(e));
    }
  };

  return (
    <SafeAreaView style={styles.safe}>

      <View style={styles.container}>
        <View style={styles.card}>
          <Text style={styles.title}>Daftar Pengguna</Text>
          <TextInput
            style={styles.input}
            placeholder="Username"
            placeholderTextColor="#9aaed8"
            value={username}
            onChangeText={setUsername}
            autoCapitalize="none"
          />

          <TextInput
            style={styles.input}
            placeholder="Email"
            placeholderTextColor="#9aaed8"
            value={email}
            onChangeText={setEmail}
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
          <TextInput
            style={styles.input}
            placeholder="Konfirmasi Password"
            placeholderTextColor="#9aaed8"
            secureTextEntry
            value={confirmPassword}
            onChangeText={setConfirmPassword}
          />

          <TouchableOpacity style={styles.primaryBtn} onPress={handleRegister} activeOpacity={0.85}>
            <Text style={styles.primaryBtnText}>Daftar</Text>
          </TouchableOpacity>
          <View style={{ height: 10 }} />
          <TouchableOpacity style={styles.secondaryBtn} onPress={() => navigation.goBack()}>
            <Text style={styles.secondaryBtnText}>Kembali ke Login</Text>
          </TouchableOpacity>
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
  title: { fontSize: 22, textAlign: 'center', marginBottom: 14, fontWeight: '700', color: '#ff2d95' },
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
  secondaryBtn: { padding: 12, borderRadius: 12, alignItems: 'center', marginTop: 6 },
  secondaryBtnText: { color: '#ff2d95', fontWeight: '600' },
});
