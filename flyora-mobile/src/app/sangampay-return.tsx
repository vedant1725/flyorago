import React, { useEffect } from 'react';
import { Redirect } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';

export default function SangamPayReturnRoute() {
  useEffect(() => {
    WebBrowser.maybeCompleteAuthSession();
  }, []);

  return <Redirect href="/" />;
}
