-- Puntos por cada día de líder en las vueltas (sistema Cyclonomy): WT B, de 15 a 20; .Pro, de 10 a 15.
-- Las etapas ya puntuadas no cambian, salvo que se vuelvan a cargar sus resultados.

update public.scoring_rule set points = 20 where category = 'SWT' and kind = 'leader' and position = 1;
update public.scoring_rule set points = 15 where category = 'PRO' and kind = 'leader' and position = 1;
