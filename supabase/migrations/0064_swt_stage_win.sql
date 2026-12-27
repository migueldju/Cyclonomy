-- Ganar una etapa de una vuelta WT B (sistema Cyclonomy): de 75 a 80 puntos.
-- Las etapas ya puntuadas no cambian, salvo que se vuelvan a cargar sus resultados.

update public.scoring_rule set points = 80 where category = 'SWT' and kind = 'stage' and position = 1;
