/**
 * A LINHA QUE O MESTRE MANDA PARA A TELA.
 *
 * Aparece por cima da cena, em letra fina, e sai sozinha. Não tem botão
 * de fechar de propósito: fechar é um gesto, e gesto tira a pessoa da
 * cena para mexer na interface. Ela vem, é lida, e vai embora — como uma
 * coisa que se ouve, não como um aviso que se despacha.
 *
 * Fica no alto e não no meio porque o meio é onde o mapa está. Uma frase
 * sobre o corredor não pode tapar o corredor.
 */
import React, { useEffect, useState } from 'react';
import './voz-do-mestre.css';

/** Quanto tempo a frase fica. Curta para ler duas vezes, não três. */
export const SEGUNDOS_NA_TELA = 8;

export default function VozDoMestre({ frase, em, soParaMim = false }) {
  const [visivel, setVisivel] = useState(false);

  useEffect(() => {
    if (!frase || !em) { setVisivel(false); return undefined; }
    /* Frase antiga não aparece: quem abre a tela cinco minutos depois não
       deve receber o que já foi dito. */
    const idade = Date.now() - Number(em);
    if (idade > SEGUNDOS_NA_TELA * 1000) { setVisivel(false); return undefined; }
    setVisivel(true);
    const t = window.setTimeout(() => setVisivel(false), SEGUNDOS_NA_TELA * 1000 - idade);
    return () => window.clearTimeout(t);
  }, [frase, em]);

  if (!visivel || !frase) return null;
  return (
    <p className="vozm" data-so-para-mim={soParaMim ? 'sim' : undefined} role="status">
      {frase}
    </p>
  );
}
