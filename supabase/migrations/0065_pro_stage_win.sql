-- Ganar una etapa de una vuelta .Pro (sistema Cyclonomy): de 70 a 65 puntos.
-- Las etapas ya puntuadas no cambian, salvo que se vuelvan a cargar sus resultados.

update public.scoring_rule set points = 65 where category = 'PRO' and kind = 'stage' and position = 1;
