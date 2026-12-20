import { NOME_DO_GRUPO, controlesDoGrupo, gruposDaBarra } from './controlesDoMestre.mjs';
import './barra-do-mestre.css';

/**
 * A BARRA DO MESTRE
 *
 * Quatro botões que revezam os painéis que já existem. Ela não desenha
 * nenhum controle: ela decide qual aparece.
 *
 * O que ela conserta: hoje a mesa de som, o vigia do esconderijo, o
 * começo da caçada, o bilhete e a bolsa ficam todos abertos ao mesmo
 * tempo sobre o mapa — e o mapa é a coisa que a mesa está olhando.
 *
 * Por que ela fica no ALTO e no MEIO: os painéis que ela abre moram nos
 * quatro cantos de baixo, cada um no seu. Pôr a barra num canto de baixo
 * seria pôr a barra em cima de um deles.
 */
export default function BarraDoMestre({ aberto, aoAbrir }) {
  return (
    <div className="bdm" role="group" aria-label="Controles do mestre">
      {gruposDaBarra().map((grupo) => {
        const controles = controlesDoGrupo(grupo);
        return (
          <button
            key={grupo}
            type="button"
            className="bdm-botao"
            data-aberto={aberto === grupo ? 'sim' : 'nao'}
            aria-expanded={aberto === grupo}
            onClick={() => aoAbrir?.(grupo)}
            /* O resumo de cada controle vira a dica do grupo: o mestre
               lembra o que tem ali dentro sem precisar abrir para ver. */
            title={controles.map(c => c.nome).join(' · ')}
          >
            {NOME_DO_GRUPO[grupo]}
          </button>
        );
      })}
    </div>
  );
}
