import React from 'react';
import { useParams } from 'react-router-dom';
import { useContent } from './useContent';
import PhasePlayer from './PhasePlayer';

export default function GroupPlayer() {
  const { trail, group } = useParams();
  const { data, loading } = useContent(trail, group);

  if (loading) return <p>Carregando…</p>;
  if (!data) return <p>Conteúdo não encontrado.</p>;

  return <PhasePlayer phases={data.phases} />;
}
