import React, { useEffect, useState, useRef } from 
"react";
import { NavigationContainer, createNavigationContainerRef } from 
"@react-navigation/native";
import { createNativeStackNavigator } from 
"@react-navigation/native-stack";
import LoginScreen from "./screens/LoginScreen";
import RegisterScreen from "./screens/RegisterScreen";
import ChatScreen from "./screens/ChatScreen";
import firebaseHelpers from "./firebase";
import { getLocalCurrentUser } from './mmkvStorage';
import authLocal from './authLocal';
import { User } from "firebase/auth";

export type RootStackParamList = {
  Login: { prefillEmail?: string; toastMessage?: string } | undefined;
  Register: undefined;
  Chat: { name: string };
};

const Stack = 
createNativeStackNavigator<RootStackParamList>();

const navigationRef = createNavigationContainerRef<RootStackParamList>();

export default function App() {
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    (async () => {
      // Try auto-login: prefer Firebase credentials if available, otherwise
      // try local username/password auto-login.
      try {
        // firebase auto-login (keeps previous behavior)
        // getUserCredentials may contain email/password; attempt if present.
        // eslint-disable-next-line @typescript-eslint/no-var-requires
        let creds: any;
        try { creds = require('./mmkvStorage').getUserCredentials(); } catch (e) { creds = null; }
        if (creds && creds.email && creds.password) {
          const loginFn = typeof firebaseHelpers?.loginWithEmail === 'function' ? firebaseHelpers.loginWithEmail : undefined;
          if (loginFn) await loginFn(creds.email, creds.password);
          console.log('auto login with stored Firebase credentials');
        } else {
          // local auto-login (username stored under local_current_user)
          const local = getLocalCurrentUser();
          if (local) {
            // local user exists; we treat this as logged-in for navigation purposes
            console.log('auto local login for', local);
            if (navigationRef.isReady()) {
              navigationRef.reset({ index: 0, routes: [{ name: 'Chat', params: { name: local } }] });
            }
          }
        }
      } catch (err: any) {
        console.error('auto-login failed:', err?.message || err);
      }

      const onAuthFn = typeof firebaseHelpers?.onAuthStateChanged === 'function' ? firebaseHelpers.onAuthStateChanged : undefined;
      const subscribe = onAuthFn;
      if (subscribe) {
        // our exported helper expects a callback and binds the auth instance internally
        const unsub = subscribe((u: User | null) => {
          setUser(u);
        });
        const cleanup = typeof unsub === 'function' ? unsub : () => {};
        (globalThis as any).__appAuthUnsub = cleanup;
      } else {
        console.warn('onAuthStateChanged not available; auth listener not registered');
      }

      // If a user is already logged in (or after auto-login), navigate to Chat
      // using any available display name (from Firebase user or local cache).
      // If a Firebase user is already logged in, navigate to Chat using display name.
      if (firebaseHelpers?.auth?.currentUser) {
        const current = firebaseHelpers.auth.currentUser;
        // Prefer the locally stored username, otherwise fall back to email prefix
        const local = getLocalCurrentUser();
        const display = local || (current.email ? current.email.split('@')[0] : 'Anonymous');
        try {
          if (navigationRef.isReady()) {
            navigationRef.reset({ index: 0, routes: [{ name: 'Chat', params: { name: display } }] });
          }
        } catch (e) {
          // ignore navigation errors during startup
        }
      }

      return () => {
        try {
          const c = (globalThis as any).__appAuthUnsub;
          if (typeof c === 'function') c();
        } catch (e) {
          // ignore
        }
      };
    })();
  }, []);

  return (
    
    
    <NavigationContainer>
    
    
    
      <Stack.Navigator>
    
    
    
        
        <Stack.Screen name="Login" 
        component={LoginScreen} />

        <Stack.Screen name="Register" component={RegisterScreen} />
    
    
    
        
        <Stack.Screen name="Chat" 
        component={ChatScreen} />
    
    
      </Stack.Navigator>
    
    </NavigationContainer>
  );
}