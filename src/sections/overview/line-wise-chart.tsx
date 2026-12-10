import type { Dayjs } from 'dayjs';
import type { CardProps } from '@mui/material/Card';
import type { ChartOptions } from 'src/components/chart';
import type { WorkforceLineItem } from 'src/api/dashboard';

import dayjs from 'dayjs';
import { useRef, useMemo, useState, useEffect, useCallback } from 'react';

import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Stack from '@mui/material/Stack';
import Divider from '@mui/material/Divider';
import IconButton from '@mui/material/IconButton';
import CardHeader from '@mui/material/CardHeader';
import Typography from '@mui/material/Typography';
import ToggleButton from '@mui/material/ToggleButton';
import { alpha, useTheme } from '@mui/material/styles';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';

import { fNumber } from 'src/utils/format-number';

import { Iconify } from 'src/components/iconify';
import { Chart, useChart } from 'src/components/chart';

import { ChartEmptyState } from './chart-empty-state';
import { DateRangeFilterButton } from './date-range-filter-button';

// ----------------------------------------------------------------------

type Props = CardProps & {
    title?: string;
    subheader?: string;
    data: WorkforceLineItem[];
    loading?: boolean;
    startDate?: Dayjs;
    endDate?: Dayjs;
    onDateChange?: (start: Dayjs, end: Dayjs, presetKey?: string) => void;
    onResetDate?: () => void;
};

export function LineWiseChart({
    title = 'Line-Wise Workforce & Attendance',
    subheader = 'Live headcount and attendance across production lines',
    data = [],
    loading,
    startDate,
    endDate,
    onDateChange,
    onResetDate,
    sx,
    ...other
}: Props) {
    const theme = useTheme();
    const VISIBLE_LINES = 10;
    const [viewMode, setViewMode] = useState<'counts' | 'rate'>('counts');
    const [internalStart, setInternalStart] = useState<Dayjs>(dayjs());
    const [internalEnd, setInternalEnd] = useState<Dayjs>(dayjs());

    // Horizontal drag-scroll & arrow navigation state
    const scrollContainerRef = useRef<HTMLDivElement>(null);
    const isDraggingRef = useRef(false);
    const dragStartXRef = useRef(0);
    const scrollStartLeftRef = useRef(0);
    const [canScrollLeft, setCanScrollLeft] = useState(false);
    const [canScrollRight, setCanScrollRight] = useState(false);

    const activeStart = startDate || internalStart;
    const activeEnd = endDate || internalEnd;

    const handleDateChange = (start: Dayjs, end: Dayjs, presetKey?: string) => {
        setInternalStart(start);
        setInternalEnd(end);
        onDateChange?.(start, end, presetKey);
    };

    const handleResetDate = () => {
        const today = dayjs();
        setInternalStart(today);
        setInternalEnd(today);
        if (onResetDate) {
            onResetDate();
        } else if (onDateChange) {
            onDateChange(today, today, 'Today');
        }
    };

    const isToday = activeStart.isSame(dayjs(), 'day') && activeEnd.isSame(dayjs(), 'day');

    const handleViewChange = (_: React.MouseEvent<HTMLElement>, newView: 'counts' | 'rate' | null) => {
        if (newView !== null) {
            setViewMode(newView);
        }
    };

    // Filter out Unassigned and empty lines, normalize line names (e.g. L1 -> Line 1), and sort naturally
    const assignedData = useMemo(() => (data || [])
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
            }), [data]);

    const hasOverflow = assignedData.length > VISIBLE_LINES;
    const chartInnerWidth = hasOverflow
        ? `${(assignedData.length / VISIBLE_LINES) * 100}%`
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
    }, [assignedData.length, viewMode, updateScrollButtons]);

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

    const categories = assignedData.map((d) => d.line);

    const countsSeries = [
        {
            name: 'Total Employees',
            data: assignedData.map((d) => d.total),
        },
        {
            name: isToday ? 'Present Today' : 'Present',
            data: assignedData.map((d) => d.present),
        },
        {
            name: isToday ? 'Absent Today' : 'Absent',
            data: assignedData.map((d) => d.absent),
        },
        {
            name: isToday ? 'Missing Today' : 'Missing',
            data: assignedData.map((d) => d.missing || 0),
        },
    ];

    const rateSeries = [
        {
            name: 'Attendance Rate (%)',
            data: assignedData.map((d) => d.attendance_rate),
        },
    ];

    const isRate = viewMode === 'rate';

    // Cherry Red, Green, and Amber Orange matching the Attendance Chart above
    const CHERRY_RED = '#e11d48';
    const EMERALD_GREEN = '#10b981';
    const TOTAL_STAFF_COLOR = '#0284c7';
    const AMBER_ORANGE = '#f59e0b';

    const chartColors = isRate
        ? [EMERALD_GREEN]
        : [TOTAL_STAFF_COLOR, EMERALD_GREEN, CHERRY_RED, AMBER_ORANGE];

    const maxBarValue = useMemo(
        () => Math.max(...countsSeries.flatMap((s) => s.data), 0),
        [countsSeries]
    );

    const computedColumnWidth = useMemo(() => {
        if (assignedData.length === 1) return isRate ? '12%' : '18%';
        if (assignedData.length === 2) return isRate ? '18%' : '26%';
        return isRate ? '25%' : '38%';
    }, [assignedData.length, isRate]);

    const chartOptions: ChartOptions = useChart({
        colors: chartColors,
        stroke: { show: true, width: 2, colors: ['transparent'] },
        grid: {
            padding: { top: 20, right: hasOverflow ? 16 : 0 },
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
                formatter: (val: number) => isRate ? `${val}%` : `${fNumber(val)}`,
            },
            max: isRate ? 100 : maxBarValue + Math.max(1, Math.ceil(maxBarValue * 0.15)),
        },
        tooltip: {
            shared: true,
            intersect: false,
            y: {
                formatter: (val: number) => isRate ? `${val}%` : `${fNumber(val)} employees`,
            },
        },
        plotOptions: {
            bar: {
                columnWidth: computedColumnWidth,
                borderRadius: 4,
                dataLabels: {
                    position: 'top',
                },
            },
        },
        legend: {
            position: 'top',
            horizontalAlign: 'right',
            fontWeight: 600,
        },
        dataLabels: {
            enabled: true,
            formatter: (val: number) => (val > 0 ? (isRate ? `${val}%` : val) : ''),
            offsetY: -20,
            style: {
                fontSize: '11px',
                colors: [theme.palette.text.secondary],
            },
        },
    });

    const totalAssignedHeadcount = assignedData.reduce((acc, curr) => acc + curr.total, 0);
    const totalLinesCount = assignedData.length;
    const avgPerLine = totalLinesCount > 0 ? Math.round(totalAssignedHeadcount / totalLinesCount) : 0;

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
                sx={{
                    p: 2.5,
                    pb: 1,
                    '& .MuiCardHeader-action': {
                        alignSelf: { xs: 'flex-start', md: 'center' },
                        m: 0,
                    },
                }}
                action={
                    <Stack
                        direction={{ xs: 'column', sm: 'row' }}
                        alignItems={{ xs: 'flex-start', sm: 'center' }}
                        spacing={2.5}
                    >
                        <ToggleButtonGroup
                            size="small"
                            value={viewMode}
                            exclusive
                            onChange={handleViewChange}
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
                            <ToggleButton value="counts">Headcount & Attendance</ToggleButton>
                            <ToggleButton value="rate">Attendance %</ToggleButton>
                        </ToggleButtonGroup>

                        <DateRangeFilterButton
                            startDate={activeStart}
                            endDate={activeEnd}
                            onChange={handleDateChange}
                            onReset={handleResetDate}
                            disabled={loading}
                            singleDate
                        />
                    </Stack>
                }
            />

            <Box sx={{ p: 2.5, pb: 1, pr: hasOverflow ? 9 : 2.5, position: 'relative' }}>
                {assignedData.length > 0 ? (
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
                                    series={isRate ? rateSeries : countsSeries}
                                    options={chartOptions}
                                    slotProps={{ loading: { p: 2.5 } }}
                                    sx={{ height: 320 }}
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
                                    aria-label="Previous lines"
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
                                    aria-label="Next lines"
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
                        height={320}
                        icon="solar:users-group-rounded-bold-duotone"
                        title="No line data available"
                        description="Assign employees to lines to view headcount and attendance"
                    />
                )}
            </Box>

            <Divider sx={{ borderStyle: 'dashed' }} />

            <Stack
                direction="row"
                divider={<Divider orientation="vertical" flexItem sx={{ borderStyle: 'dashed' }} />}
                sx={{ py: 1.5, px: 2.5 }}
            >
                <Box sx={{ flex: 1, textAlign: 'center' }}>
                    <Typography variant="caption" color="text.secondary" fontWeight={700} sx={{ textTransform: 'uppercase', fontSize: 10 }}>
                        Total Lines
                    </Typography>
                    <Typography variant="subtitle1" fontWeight={800} color="text.primary">
                        {totalLinesCount}
                    </Typography>
                </Box>
                <Box sx={{ flex: 1, textAlign: 'center' }}>
                    <Typography variant="caption" color="text.secondary" fontWeight={700} sx={{ textTransform: 'uppercase', fontSize: 10 }}>
                        Total Assigned
                    </Typography>
                    <Typography variant="subtitle1" fontWeight={800} color="primary.main">
                        {fNumber(totalAssignedHeadcount)}
                    </Typography>
                </Box>
                <Box sx={{ flex: 1, textAlign: 'center' }}>
                    <Typography variant="caption" color="text.secondary" fontWeight={700} sx={{ textTransform: 'uppercase', fontSize: 10 }}>
                        Average / Line
                    </Typography>
                    <Typography variant="subtitle1" fontWeight={800} color="info.main">
                        {avgPerLine}
                    </Typography>
                </Box>
            </Stack>
        </Card>
    );
}
