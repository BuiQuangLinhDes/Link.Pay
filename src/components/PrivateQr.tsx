import React, {createContext, useContext, useEffect, useState} from 'react';
import {getStoredAdminToken} from '../utils/api';

export const ViewerToken = createContext('');
export function PrivateQr({src, alt, className}: {src: string; alt: string; className?: string}) {
  const token = useContext(ViewerToken) || getStoredAdminToken();
  const [image, setImage] = useState('');
  useEffect(() => {
    setImage('');
    if (!token || !/^\/api\/uploads\/qr-[\w-]+\.(png|jpe?g|webp)$/.test(src)) return;
    const controller = new AbortController();
    let url = '';
    fetch(src, {headers: {Authorization: 'Bearer ' + token}, signal: controller.signal})
      .then(async res => {
        if (!res.ok) return;
        const blob = await res.blob();
        if (controller.signal.aborted) return;
        url = URL.createObjectURL(blob);
        setImage(url);
      }).catch(() => {});
    return () => { controller.abort(); if (url) URL.revokeObjectURL(url); };
  }, [src, token]);
  return image ? <img src={image} alt={alt} className={className} /> : <span>{alt}</span>;
}
