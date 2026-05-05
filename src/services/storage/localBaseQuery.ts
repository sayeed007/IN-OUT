import { logger } from '../../utils/logger';
import { v4 as uuidv4 } from 'uuid';
import type {
  BaseQueryFn,
  FetchArgs,
  FetchBaseQueryError,
} from '@reduxjs/toolkit/query';
import {
  appDatabaseStore,
  isAccountReferenced,
  isCategoryReferenced,
  type AppDatabase,
} from './database';
import { parseStrictNumber } from '../../utils/helpers/validationUtils';

// Custom base query that simulates REST API behavior with local storage
export const localBaseQuery: BaseQueryFn<
  string | FetchArgs,
  unknown,
  FetchBaseQueryError
> = async (args): Promise<{ data: unknown } | { error: FetchBaseQueryError }> => {
  // Create timeout promise to simulate network behavior
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise((_, reject) => {
    timeoutId = setTimeout(() => {
      reject(new Error('AbortError: Operation timed out'));
    }, 5000); // 5 second timeout
  });

  try {
    // Normalize args
    const { url, method = 'GET', body } = typeof args === 'string' ? { url: args } : args;

    // Wrap the operation in a race with timeout
    const operationPromise = (async () => {

      // Parse URL and params
      const [pathname, search] = url.split('?');
      const pathParts = pathname.split('/').filter(Boolean); // Remove empty strings
      const resource = pathParts[0]; // First part is the resource name

      // Parse query params manually for React Native compatibility
      const parseQueryParams = (queryString: string): Record<string, string> => {
        if (!queryString) return {};
        return queryString.split('&').reduce((acc, param) => {
          const [key, value] = param.split('=');
          if (key) acc[key] = decodeURIComponent(value || '');
          return acc;
        }, {} as Record<string, string>);
      };
      const params = parseQueryParams(search || '');

      logger.log(`LocalBaseQuery: ${method.toUpperCase()} ${pathname}`, body ? { body } : '');

      // Load database
      const db = await appDatabaseStore.load();
      let result;

      switch (method.toUpperCase()) {
        case 'GET': {
          if (pathname.includes('/') && pathname.split('/').length === 3) {
            // GET /resource/:id
            const [, resourceName, id] = pathname.split('/');
            const resourceData = db[resourceName as keyof AppDatabase];
            if (!Array.isArray(resourceData)) {
              return { error: { status: 400, data: `Invalid resource: ${resourceName}` } as FetchBaseQueryError };
            }
            const item = resourceData.find((dbItem: any) => dbItem.id === id);
            if (!item) {
              return { error: { status: 404, data: 'Not found' } as FetchBaseQueryError };
            }
            result = item;
          } else {
            // GET /resource with optional query params
            const resourceData = db[resource as keyof AppDatabase];
            if (!Array.isArray(resourceData)) {
              return { error: { status: 400, data: `Invalid resource: ${resource}` } as FetchBaseQueryError };
            }
            let data = [...resourceData];

            // Apply filters
            const typeParam = params.type;
            if (typeParam) {
              data = data.filter((item: any) => item.type === typeParam);
            }

            const dateGteParam = params.date_gte;
            if (dateGteParam) {
              const startDate = new Date(dateGteParam);
              data = data.filter((item: any) => new Date(item.date) >= startDate);
            }

            const dateLteParam = params.date_lte;
            if (dateLteParam) {
              const endDate = new Date(dateLteParam);
              data = data.filter((item: any) => new Date(item.date) <= endDate);
            }

            const monthParam = params.month;
            if (monthParam) {
              data = data.filter((item: any) => item.month === monthParam);
            }

            const categoryIdParam = params.categoryId;
            if (categoryIdParam) {
              data = data.filter((item: any) => item.categoryId === categoryIdParam);
            }

            const periodIdParam = params.periodId;
            if (periodIdParam) {
              data = data.filter((item: any) => item.periodId === periodIdParam);
            }

            // Apply sorting
            const sortBy = params._sort || 'createdAt';
            const sortOrder = params._order || 'desc';

            data.sort((a: any, b: any) => {
              const aVal = a[sortBy];
              const bVal = b[sortBy];

              // Handle numerical sorting for balance fields
              if (sortBy === 'openingBalance' || sortBy === 'amount') {
                const numA = typeof aVal === 'number' ? aVal : parseFloat(aVal) || 0;
                const numB = typeof bVal === 'number' ? bVal : parseFloat(bVal) || 0;

                if (sortOrder === 'desc') {
                  return numB - numA;
                }
                return numA - numB;
              }

              // Handle string/date sorting
              if (sortOrder === 'desc') {
                return aVal < bVal ? 1 : -1;
              }
              return aVal > bVal ? 1 : -1;
            });

            // Apply pagination
            const pageParam = params._page;
            const limitParam = params._limit;
            const page = parseInt(pageParam || '1', 10);
            const limit = parseInt(limitParam || '1000', 10);
            const start = (page - 1) * limit;
            const end = start + limit;

            result = data.slice(start, end);
          }
          break;
        }

        case 'POST': {
          const id = uuidv4();
          const now = new Date().toISOString();
          const newItem = {
            ...body,
            id,
            createdAt: now,
            updatedAt: now
          };

          const resourceArray = db[resource as keyof AppDatabase] as any[];

          if (!resourceArray || !Array.isArray(resourceArray)) {
            return { error: { status: 400, data: `Invalid resource: ${resource}` } as FetchBaseQueryError };
          }

          if (resource === 'accounts') {
            const startingBalance = parseStrictNumber((newItem as any).openingBalance ?? 0);
            if (startingBalance === null) {
              return { error: { status: 400, data: 'Account opening balance must be a valid number' } as FetchBaseQueryError };
            }
            (newItem as any).openingBalance = startingBalance;
            (newItem as any).initialBalance = startingBalance;
          }

          resourceArray.push(newItem);
          await appDatabaseStore.save(db);
          result = newItem;
          break;
        }

        case 'PUT':
        case 'PATCH': {
          const id = pathname.split('/').pop() || (body as any)?.id;
          const resourceArray = db[resource as keyof AppDatabase] as any[];

          if (!resourceArray || !Array.isArray(resourceArray)) {
            return { error: { status: 400, data: `Invalid resource: ${resource}` } as FetchBaseQueryError };
          }

          const index = resourceArray.findIndex((item: any) => item.id === id);

          if (index === -1) {
            return { error: { status: 404, data: 'Not found' } as FetchBaseQueryError };
          }

          const updatedItem = {
            ...resourceArray[index],
            ...body,
            updatedAt: new Date().toISOString()
          };

          if (resource === 'accounts' && body && Object.prototype.hasOwnProperty.call(body as object, 'openingBalance')) {
            const startingBalance = parseStrictNumber((body as any).openingBalance);
            if (startingBalance === null) {
              return { error: { status: 400, data: 'Account opening balance must be a valid number' } as FetchBaseQueryError };
            }
            (updatedItem as any).openingBalance = startingBalance;
            (updatedItem as any).initialBalance = startingBalance;
          }

          resourceArray[index] = updatedItem;
          await appDatabaseStore.save(db);
          result = updatedItem;
          break;
        }

        case 'DELETE': {
          const id = pathname.split('/').pop();
          const resourceArray = db[resource as keyof AppDatabase] as any[];

          if (!resourceArray || !Array.isArray(resourceArray)) {
            return { error: { status: 400, data: `Invalid resource: ${resource}` } as FetchBaseQueryError };
          }

          const index = resourceArray.findIndex((item: any) => item.id === id);

          if (index === -1) {
            return { error: { status: 404, data: 'Not found' } as FetchBaseQueryError };
          }

          if (resource === 'accounts' && id && isAccountReferenced(db, id)) {
            return {
              error: {
                status: 409,
                data: 'Account cannot be deleted because transactions reference it. Archive it instead.',
              } as FetchBaseQueryError,
            };
          }

          if (resource === 'categories' && id && isCategoryReferenced(db, id)) {
            return {
              error: {
                status: 409,
                data: 'Category cannot be deleted because transactions or budgets reference it. Archive it instead.',
              } as FetchBaseQueryError,
            };
          }

          resourceArray.splice(index, 1);
          await appDatabaseStore.save(db);
          result = { id };
          break;
        }

        default:
          return { error: { status: 405, data: 'Method not allowed' } as FetchBaseQueryError };
      }

      logger.log(`LocalBaseQuery result:`, result);
      return { data: result };
    })();

    // Race between operation and timeout
    const result = await Promise.race([operationPromise, timeoutPromise]);
    return result as { data: unknown } | { error: FetchBaseQueryError };
  } catch (error) {
    logger.error('LocalBaseQuery error:', error);

    // Handle timeout errors specifically
    if (error instanceof Error && error.message.includes('AbortError')) {
      return {
        error: {
          status: 'TIMEOUT_ERROR' as const,
          error: error.message
        } as FetchBaseQueryError
      };
    }

    return {
      error: {
        status: 500,
        data: error instanceof Error ? error.message : 'Unknown error'
      } as FetchBaseQueryError
    };
  } finally {
    if (timeoutId) {
      clearTimeout(timeoutId);
    }
  }
};
