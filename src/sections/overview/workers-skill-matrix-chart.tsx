import type { CardProps } from '@mui/material/Card';
import type { ChartOptions } from 'src/components/chart';
import type { SkillMatrixGroupItem, SkillDistributionItem } from 'src/api/dashboard';

import { useRef, useMemo, useState, useEffect, useCallback } from 'react';

import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Grid from '@mui/material/Grid';
import Stack from '@mui/material/Stack';
import Divider from '@mui/material/Divider';
import IconButton from '@mui/material/IconButton';
import CardHeader from '@mui/material/CardHeader';
import Typography from '@mui/material/Typography';
import ToggleButton from '@mui/material/ToggleButton';
import { alpha, useTheme } from '@mui/material/styles';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';

import { fNumber } from 'src/utils/format-number';

import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';
import { Chart, useChart } from 'src/components/chart';

import { ChartEmptyState } from './chart-empty-state';

// ----------------------------------------------------------------------

type Props = CardProps & {
    title?: string;
    subheader?: string;
    totalWorkers: number;
    overall: SkillDistributionItem[];
    lineMatrix: SkillMatrixGroupItem[];
    departmentMatrix: SkillMatrixGroupItem[];
    summary?: Record<string, number>;
    loading?: boolean;
};

const KNOWN_SKILL_COLORS: Record<string, string> = {
    'Highly Skilled': '#10b981',  // Emerald Green
    'Skilled': '#3b82f6',         // Blue
    'Semi Skilled': '#f59e0b',    // Amber
    'Unskilled': '#64748b',       // Slate Grey
    'Unassigned': '#94a3b8',      // Muted Slate
};

const EXTENDED_PALETTE = [
    '#8b5cf6', // Purple
    '#ec4899', // Pink / Rose
    '#06b6d4', // Cyan
    '#f97316', // Orange
    '#14b8a6', // Teal
    '#6366f1', // Indigo
    '#eab308', // Yellow
    '#d946ef', // Fuchsia
    '#84cc16', // Lime
];

function getSkillColor(skillName: string, index = 0): string {
    const trimmed = (skillName || '').trim();
    if (KNOWN_SKILL_COLORS[trimmed]) {
        return KNOWN_SKILL_COLORS[trimmed];
    }
    return EXTENDED_PALETTE[index % EXTENDED_PALETTE.length];
}

export function WorkersSkillMatrixChart({
    title = 'Employee Skill Matrix',
    subheader = 'Competency levels & skill distribution across production lines',
    totalWorkers = 0,
    overall = [],
    lineMatrix = [],
    departmentMatrix = [],
    summary,
    loading,
    sx,
    ...other
}: Props) {
    const theme = useTheme();
    const VISIBLE_COLUMNS = 10;
    const [dimension, setDimension] = useState<'line' | 'department'>('line');

    // Horizontal drag-scroll & arrow navigation state
    const scrollContainerRef = useRef<HTMLDivElement>(null);
    const isDraggingRef = useRef(false);
    const dragStartXRef = useRef(0);
    const scrollStartLeftRef = useRef(0);
    const [canScrollLeft, setCanScrollLeft] = useState(false);
    const [canScrollRight, setCanScrollRight] = useState(false);

    const handleDimensionChange = (_: React.MouseEvent<HTMLElement>, newDim: 'line' | 'department' | null) => {
        if (newDim !== null) {
            setDimension(newDim);
            if (scrollContainerRef.current) {
                scrollContainerRef.current.scrollLeft = 0;
            }
        }
    };

    const isLine = dimension === 'line';

    const activeData = useMemo(() => {
        if (isLine) {
            return (lineMatrix || [])
                .filter((d) => {
                    if (!d || !d.line) return false;
                    const trimmed = d.line.trim().toLowerCase();
                    return trimmed !== '' && trimmed !== 'unassigned' && trimmed !== 'none' && trimmed !== 'null';
                })
                .map((d) => {
                    let formattedLine = (d.line || '').trim();
                    const match = formattedLine.match(/^L\s*(\d+)$/i);
                    if (match) {
                        formattedLine = `Line ${match[1]}`;
                    }
                    return {
                        ...d,
                        line: formattedLine,
                    };
                })
                .sort((a, b) => {
                    const lineA = a.line || '';
                    const lineB = b.line || '';
                    const numA = parseInt(lineA.replace(/\D/g, ''), 10);
                    const numB = parseInt(lineB.replace(/\D/g, ''), 10);
                    if (!isNaN(numA) && !isNaN(numB)) {
                        return numA - numB;
                    }
                    return lineA.localeCompare(lineB, undefined, { numeric: true, sensitivity: 'base' });
                });
        }
        return (departmentMatrix || []).filter((d) => {
            if (!d || !d.department) return false;
            const trimmed = d.department.trim().toLowerCase();
            return trimmed !== '' && trimmed !== 'unassigned' && trimmed !== 'none' && trimmed !== 'null';
        });
    }, [isLine, lineMatrix, departmentMatrix]);

    // Filter display skills (exclude Unassigned from chart and cards)
    const displaySkills = useMemo(
        () =>
            (overall || []).filter((item) => {
                if (!item || !item.skill) return false;
                if (item.skill.toLowerCase() === 'unassigned') return false;
                return true;
            }),
        [overall]
    );

    // Distinct skill names for series and chart
    const skillList = useMemo(() => {
        const names = displaySkills.map((d) => d.skill);
        return names.length > 0 ? names : ['Highly Skilled', 'Skilled', 'Semi Skilled', 'Unskilled'];
    }, [displaySkills]);

    const hasOverflow = activeData.length > VISIBLE_COLUMNS;
    const chartInnerWidth = hasOverflow
        ? `${(activeData.length / VISIBLE_COLUMNS) * 100}%`
        : '100%';

    const updateScrollButtons = useCallback(() => {
        const el = scrollContainerRef.current;
        if (!el) return;
        setCanScrollLeft(el.scrollLeft > 2);
        setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 2);
    }, []);

    useEffect(() => {
        const timer = setTimeout(updateScrollButtons, 50);
        return () => clearTimeout(timer);
    }, [activeData.length, dimension, updateScrollButtons]);

    const handleScrollByPage = (direction: 'prev' | 'next') => {
        const el = scrollContainerRef.current;
        if (!el) return;
        const step = el.clientWidth || 400;
        el.scrollBy({ left: direction === 'next' ? step : -step, behavior: 'smooth' });
    };

    const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
        if (e.button !== 0 || !hasOverflow) return;
        const el = scrollContainerRef.current;
        if (!el) return;
        isDraggingRef.current = true;
        dragStartXRef.current = e.clientX;
        scrollStartLeftRef.current = el.scrollLeft;
        el.style.cursor = 'grabbing';
    };

    const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
        if (!isDraggingRef.current) return;
        const el = scrollContainerRef.current;
        if (!el) return;
        const dx = e.clientX - dragStartXRef.current;
        el.scrollLeft = scrollStartLeftRef.current - dx;
    };

    const handleMouseUpOrLeave = () => {
        const el = scrollContainerRef.current;
        isDraggingRef.current = false;
        if (el) {
            el.style.cursor = hasOverflow ? 'grab' : 'default';
        }
    };

    const categories = activeData.map((d) => (isLine ? (d.line || '') : (d.department || 'Unassigned')));

    const series = useMemo(
        () =>
            skillList.map((skillName) => ({
                name: skillName,
                data: activeData.map((d) => (d as Record<string, any>)[skillName] || 0),
            })),
        [skillList, activeData]
    );

    const chartColors = useMemo(
        () => skillList.map((s, idx) => getSkillColor(s, idx)),
        [skillList]
    );

    const chartOptions: ChartOptions = useChart({
        chart: {
            stacked: true,
            stackType: 'normal',
        },
        colors: chartColors,
        stroke: { show: true, width: 2, colors: [theme.palette.background.paper] },
        grid: {
            padding: { top: 12, right: hasOverflow ? 16 : 0 },
        },
        xaxis: {
            categories,
            labels: {
                rotate: 0,
                trim: true,
                style: {
                    fontSize: '12px',
                    fontWeight: 600,
                },
            },
        },
        yaxis: {
            min: 0,
            labels: {
                formatter: (val: number) => `${fNumber(val)}`,
            },
        },
        tooltip: {
            shared: true,
            intersect: false,
            y: {
                formatter: (val: number) => `${fNumber(val)} workers`,
            },
        },
        plotOptions: {
            bar: {
                columnWidth: '45%',
                borderRadius: 4,
            },
        },
        legend: {
            position: 'top',
            horizontalAlign: 'right',
            fontWeight: 600,
            markers: {
                shape: 'circle',
                size: 6,
            },
        },
        dataLabels: {
            enabled: false,
        },
    });

    return (
        <Card
            sx={{
                border: (t) => `1px solid ${alpha(t.palette.grey[500], 0.12)}`,
                boxShadow: (t) => t.customShadows?.card,
                ...sx,
            }}
            {...other}
        >
            <CardHeader
                title={
                    <Stack direction="row" alignItems="center" spacing={1}>
                        <Box>
                            <Typography variant="h6">{title}</Typography>
                        </Box>
                    </Stack>
                }
                subheader={subheader}
                action={
                    <ToggleButtonGroup
                        size="small"
                        value={dimension}
                        exclusive
                        onChange={handleDimensionChange}
                        sx={{
                            p: '3px',
                            borderRadius: '24px',
                            bgcolor: (t) => alpha(t.palette.grey[500], 0.08),
                            border: (t) => `1px solid ${alpha(t.palette.grey[500], 0.12)}`,
                            '& .MuiToggleButtonGroup-grouped': {
                                border: 0,
                                '&:not(:first-of-type)': {
                                    borderRadius: '20px',
                                },
                                '&:first-of-type': {
                                    borderRadius: '20px',
                                },
                            },
                            '& .MuiToggleButton-root': {
                                px: 1.75,
                                py: 0.5,
                                fontSize: 12,
                                fontWeight: 700,
                                textTransform: 'none',
                                borderRadius: '20px',
                                color: 'text.secondary',
                                transition: 'all 0.2s ease-in-out',
                                '&:hover': {
                                    bgcolor: 'transparent',
                                    color: 'text.primary',
                                },
                                '&.Mui-selected': {
                                    bgcolor: 'primary.main',
                                    color: '#ffffff',
                                    boxShadow: (t) => `0 2px 8px ${alpha(t.palette.primary.main, 0.35)}`,
                                    '&:hover': {
                                        bgcolor: 'primary.dark',
                                        color: '#ffffff',
                                    },
                                },
                            },
                        }}
                    >
                        <ToggleButton value="line">By Production Line</ToggleButton>
                        <ToggleButton value="department">By Department</ToggleButton>
                    </ToggleButtonGroup>
                }
            />

            {/* Quick Summary Metric Badges */}
            <Box sx={{ px: 2.5, pt: 2 }}>
                <Grid container spacing={1.5}>
                    {/* 1. Total Workers Badge (Distinct Indigo/Violet) */}
                    <Grid size={{ xs: 6, sm: 4, md: 2.4 }}>
                        <Box
                            sx={{
                                p: 1.5,
                                borderRadius: 1.5,
                                bgcolor: alpha('#6366f1', 0.06),
                                border: `1px solid ${alpha('#6366f1', 0.24)}`,
                            }}
                        >
                            <Typography variant="caption" sx={{ color: '#6366f1', fontWeight: 800, textTransform: 'uppercase', fontSize: 10 }}>
                                Total Employees
                            </Typography>
                            <Typography variant="h5" fontWeight={800} sx={{ color: '#4338ca', mt: 0.25 }}>
                                {fNumber(totalWorkers)}
                            </Typography>
                            <Label
                                variant="soft"
                                sx={{
                                    mt: 0.5,
                                    fontSize: 10,
                                    height: 18,
                                    fontWeight: 700,
                                    bgcolor: alpha('#6366f1', 0.12),
                                    color: '#6366f1',
                                }}
                            >
                                100% Workforce
                            </Label>
                        </Box>
                    </Grid>

                    {/* 2. Dynamic Master Skills Badges */}
                    {displaySkills.map((item, index) => {
                        const color = getSkillColor(item.skill, index);
                        return (
                            <Grid key={item.skill} size={{ xs: 6, sm: 4, md: 2.4 }}>
                                <Box
                                    sx={{
                                        p: 1.5,
                                        borderRadius: 1.5,
                                        bgcolor: alpha(color, 0.06),
                                        border: `1px solid ${alpha(color, 0.24)}`,
                                    }}
                                >
                                    <Typography
                                        variant="caption"
                                        noWrap
                                        sx={{
                                            color,
                                            fontWeight: 800,
                                            textTransform: 'uppercase',
                                            fontSize: 10,
                                            display: 'block',
                                        }}
                                        title={item.skill}
                                    >
                                        {item.skill}
                                    </Typography>
                                    <Typography variant="h5" fontWeight={800} sx={{ color, mt: 0.25 }}>
                                        {fNumber(item.count || 0)}
                                    </Typography>
                                    <Label
                                        variant="soft"
                                        sx={{
                                            mt: 0.5,
                                            fontSize: 10,
                                            height: 18,
                                            fontWeight: 700,
                                            bgcolor: alpha(color, 0.12),
                                            color,
                                        }}
                                    >
                                        {item.percentage}% of Employees
                                    </Label>
                                    {item.levels && item.levels.length > 0 && (
                                        <Stack direction="row" flexWrap="wrap" gap={0.5} sx={{ mt: 1 }}>
                                            {item.levels.map((lvl) => (
                                                <Box
                                                    key={lvl.level}
                                                    sx={{
                                                        px: 0.75,
                                                        py: 0.2,
                                                        borderRadius: 0.75,
                                                        bgcolor: alpha(color, 0.1),
                                                        border: `1px solid ${alpha(color, 0.22)}`,
                                                        fontSize: 10,
                                                        fontWeight: 700,
                                                        color,
                                                        lineHeight: 1.4,
                                                    }}
                                                >
                                                    {lvl.level}: {fNumber(lvl.count)}
                                                </Box>
                                            ))}
                                        </Stack>
                                    )}
                                </Box>
                            </Grid>
                        );
                    })}
                </Grid>
            </Box>

            {/* Stacked Competency Bar Chart */}
            <Box sx={{ p: 2.5, pb: 1, pr: hasOverflow ? 9 : 2.5, position: 'relative' }}>
                {activeData.length > 0 ? (
                    <>
                        <Box
                            ref={scrollContainerRef}
                            onScroll={updateScrollButtons}
                            onMouseDown={handleMouseDown}
                            onMouseMove={handleMouseMove}
                            onMouseUp={handleMouseUpOrLeave}
                            onMouseLeave={handleMouseUpOrLeave}
                            sx={{
                                width: '100%',
                                overflowX: hasOverflow ? 'auto' : 'hidden',
                                overflowY: 'hidden',
                                cursor: hasOverflow ? 'grab' : 'default',
                                userSelect: 'none',
                                '&::-webkit-scrollbar': { display: 'none' },
                                scrollbarWidth: 'none',
                            }}
                        >
                            <Box sx={{ width: chartInnerWidth, minWidth: '100%' }}>
                                <Chart
                                    type="bar"
                                    series={series}
                                    options={chartOptions}
                                    slotProps={{ loading: { p: 2.5 } }}
                                    sx={{ height: 340 }}
                                />
                            </Box>
                        </Box>
                        {hasOverflow && (
                            <Stack
                                direction="row"
                                spacing={0.5}
                                sx={{
                                    position: 'absolute',
                                    right: 12,
                                    top: '50%',
                                    transform: 'translateY(-50%)',
                                    zIndex: 2,
                                }}
                            >
                                <IconButton
                                    size="small"
                                    aria-label="Previous columns"
                                    disabled={!canScrollLeft}
                                    onClick={() => handleScrollByPage('prev')}
                                    sx={{
                                        width: 28,
                                        height: 28,
                                        bgcolor: 'background.paper',
                                        border: (t) => `1px solid ${alpha(t.palette.grey[500], 0.24)}`,
                                        boxShadow: (t) => t.customShadows?.z8,
                                        '&:hover': { bgcolor: 'action.hover' },
                                        '&.Mui-disabled': { opacity: 0.4, bgcolor: 'background.paper' },
                                    }}
                                >
                                    <Iconify icon="eva:arrow-ios-forward-fill" width={16} sx={{ transform: 'rotate(180deg)' }} />
                                </IconButton>
                                <IconButton
                                    size="small"
                                    aria-label="Next columns"
                                    disabled={!canScrollRight}
                                    onClick={() => handleScrollByPage('next')}
                                    sx={{
                                        width: 28,
                                        height: 28,
                                        bgcolor: 'background.paper',
                                        border: (t) => `1px solid ${alpha(t.palette.grey[500], 0.24)}`,
                                        boxShadow: (t) => t.customShadows?.z8,
                                        '&:hover': { bgcolor: 'action.hover' },
                                        '&.Mui-disabled': { opacity: 0.4, bgcolor: 'background.paper' },
                                    }}
                                >
                                    <Iconify icon="eva:arrow-ios-forward-fill" width={16} />
                                </IconButton>
                            </Stack>
                        )}
                    </>
                ) : (
                    <ChartEmptyState
                        height={340}
                        icon="solar:target-bold-duotone"
                        title="No skill matrix records available"
                        description="Skill level distribution will appear once worker profiles are updated"
                    />
                )}
            </Box>

            <Divider sx={{ borderStyle: 'dashed' }} />

            {/* Detailed Matrix Breakdown Footer */}
            <Stack
                direction={{ xs: 'column', sm: 'row' }}
                spacing={2}
                justifyContent="space-between"
                alignItems="center"
                sx={{ py: 1.5, px: 2.5, bgcolor: (t) => alpha(t.palette.grey[500], 0.02) }}
            >
                <Typography variant="caption" color="text.secondary">
                    Active Employees Tracked: <strong>{totalWorkers} employees</strong> across {activeData.length} {isLine ? 'production lines' : 'departments'}
                </Typography>

                <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap">
                    {displaySkills.map((item, idx) => {
                        const color = getSkillColor(item.skill, idx);
                        return (
                            <Stack key={item.skill} direction="row" alignItems="center" spacing={0.5} sx={{ my: 0.5 }}>
                                <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: color }} />
                                <Typography variant="caption" fontWeight={600} color="text.secondary">
                                    {item.skill}
                                </Typography>
                            </Stack>
                        );
                    })}
                </Stack>
            </Stack>
        </Card>
    );
}
