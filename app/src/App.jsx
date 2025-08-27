import React from 'react';
import { Routes, Route } from 'react-router-dom';
import GroupPlayer from './engine/GroupPlayer';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<p>Escolha um grupo na URL, por exemplo /trail/alfabetizacao/group/ABCDE</p>} />
      <Route path="/trail/:trail/group/:group/*" element={<GroupPlayer />} />
    </Routes>
  );
}
