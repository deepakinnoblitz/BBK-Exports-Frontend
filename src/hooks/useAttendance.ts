import type { TimeFilterValue } from 'src/sections/report/components/report-attribute-filters';

import { useState, useEffect, useCallback } from 'react';

import { frappeRequest } from 'src/utils/csrf';

import { fetchAttendance } from 'src/api/attendance';

export function useAttendance(
    page: number,
    pageSize: number,
    search: string,
    orderBy?: string,
    order?: 'asc' | 'desc',
    startDate?: string,
    endDate?: string,
    filterStatus?: string,
    filterEmployee?: string | null,
    filterDepartment?: string[],
    filterDesignation?: string[],
    filterEmployeeType?: string[],
    filterLine?: string[],
    filterShift?: string[],
    filterInTime?: TimeFilterValue,
    filterOutTime?: TimeFilterValue
) {
    const [data, setData] = useState<any[]>([]);
    const [total, setTotal] = useState(0);
    const [loading, setLoading] = useState(true);

    const refetch = useCallback(async () => {
        setLoading(true);
        try {
            const filters: any[] = [];

            // Add date range filters
            if (startDate) {
                filters.push(['Attendance', 'attendance_date', '>=', startDate]);
            }
            if (endDate) {
                filters.push(['Attendance', 'attendance_date', '<=', endDate]);
            }

            // Add status filter
            if (filterStatus && filterStatus !== 'all') {
                filters.push(['Attendance', 'status', '=', filterStatus]);
            }

            // Add shift filter
            if (filterShift && filterShift.length > 0) {
                filters.push(['Attendance', 'shift', 'in', filterShift]);
            }

            // Add In Time / Out Time filters
            const applyTimeFilter = (field: 'in_time' | 'out_time', tf?: TimeFilterValue) => {
                if (!tf || !tf.operator) return;
                if (tf.operator === 'between') {
                    if (tf.time && tf.toTime) {
                        filters.push(['Attendance', field, 'is', 'set']);
                        filters.push(['Attendance', field, '!=', '00:00:00']);
                        filters.push(['Attendance', field, 'between', [tf.time, tf.toTime]]);
                    }
                } else if (tf.time) {
                    filters.push(['Attendance', field, 'is', 'set']);
                    filters.push(['Attendance', field, '!=', '00:00:00']);
                    filters.push(['Attendance', field, tf.operator, tf.time]);
                }
            };
            applyTimeFilter('in_time', filterInTime);
            applyTimeFilter('out_time', filterOutTime);

            // Resolve Employee attribute filters if any
            const empAttrFilters: any[] = [];
            if (filterDepartment && filterDepartment.length > 0) {
                empAttrFilters.push(['Employee', 'department', 'in', filterDepartment]);
            }
            if (filterDesignation && filterDesignation.length > 0) {
                empAttrFilters.push(['Employee', 'designation', 'in', filterDesignation]);
            }
            if (filterEmployeeType && filterEmployeeType.length > 0) {
                empAttrFilters.push(['Employee', 'employee_type', 'in', filterEmployeeType]);
            }
            if (filterLine && filterLine.length > 0) {
                empAttrFilters.push(['Employee', 'line_order', 'in', filterLine]);
            }

            if (empAttrFilters.length > 0) {
                if (filterEmployee) {
                    empAttrFilters.push(['Employee', 'name', '=', filterEmployee]);
                }
                const empRes = await frappeRequest(
                    `/api/method/frappe.client.get_list?doctype=Employee&filters=${encodeURIComponent(
                        JSON.stringify(empAttrFilters)
                    )}&fields=${encodeURIComponent(JSON.stringify(['name']))}&limit_page_length=0`
                );
                const empJson = await empRes.json();
                const empNames = (empJson?.message || []).map((e: any) => e.name);
                if (empNames.length > 0) {
                    filters.push(['Attendance', 'employee', 'in', empNames]);
                } else {
                    filters.push(['Attendance', 'employee', '=', '__NO_MATCH__']);
                }
            } else if (filterEmployee) {
                filters.push(['Attendance', 'employee', '=', filterEmployee]);
            }

            const result = await fetchAttendance({
                page,
                page_size: pageSize,
                search,
                orderBy,
                order,
                filters: filters.length > 0 ? filters : undefined
            });
            setData(result.data);
            setTotal(result.total);
        } catch (error) {
            console.error('Failed to fetch attendance:', error);
        } finally {
            setLoading(false);
        }
    }, [
        page,
        pageSize,
        search,
        orderBy,
        order,
        startDate,
        endDate,
        filterStatus,
        filterEmployee,
        filterDepartment,
        filterDesignation,
        filterEmployeeType,
        filterLine,
        filterShift,
        filterInTime,
        filterOutTime,
    ]);

    useEffect(() => {
        refetch();
    }, [refetch]);

    return { data, total, loading, refetch };
}
