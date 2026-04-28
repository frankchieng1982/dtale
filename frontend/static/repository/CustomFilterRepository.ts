import { ColumnFilter, OutlierFilter } from '../dtale/DataViewerState';
import { buildURLString } from '../redux/actions/url-utils';
import { FilterPreset, PredefinedFilterValue } from '../redux/state/AppState';

import * as GenericRepository from './GenericRepository';

/**
 * Test a custom filter.
 *
 * @param dataId the identifier of the data instance you would like the code export for.
 * @param query the custom query we would like to test to make sure its valid.
 * @return response information on whether the query was successful or not.
 */
export async function save(dataId: string, query: string): Promise<GenericRepository.BaseResponse | undefined> {
  return await GenericRepository.getDataFromService<GenericRepository.BaseResponse>(
    buildURLString(`/dtale/test-filter/${dataId}`, { query, save: `${true}` }),
  );
}

/** Axios response for loading information regarding custom query filters */
export interface LoadInfoResponse extends GenericRepository.BaseResponse {
  contextVars: Array<{ name: string; value: string }>;
  query: string;
  highlightFilter: boolean;
  columnFilters: Record<string, ColumnFilter>;
  outlierFilters: Record<string, OutlierFilter>;
  predefinedFilters: Record<string, PredefinedFilterValue>;
  invertFilter: boolean;
  filterPresets?: Record<string, FilterPreset>;
}

/**
 * Load custom query filter information related to this data.
 *
 * @param dataId the identifier of the data instance you would like the code export for.
 * @return custom query filter information for this data.
 */
export async function loadInfo(dataId: string): Promise<LoadInfoResponse | undefined> {
  return await GenericRepository.getDataFromService<LoadInfoResponse>(
    buildURLString(`/dtale/filter-info/${dataId}`, {}),
  );
}

/** Response for saving a filter preset */
export interface SaveFilterPresetResponse extends GenericRepository.BaseResponse {
  filterPresets: Record<string, FilterPreset>;
}

/**
 * Save current filter configuration as a named preset.
 *
 * @param dataId the identifier of the data instance
 * @param name the name of the preset to save
 * @return response with updated filter presets
 */
export async function saveFilterPreset(
  dataId: string,
  name: string,
): Promise<SaveFilterPresetResponse | undefined> {
  return await GenericRepository.getDataFromService<SaveFilterPresetResponse>(
    buildURLString(`/dtale/save-filter-preset/${dataId}`, { name }),
  );
}

/** Response for applying a filter preset */
export interface ApplyFilterPresetResponse extends GenericRepository.BaseResponse {
  query?: string;
  highlightFilter?: boolean;
  columnFilters?: Record<string, ColumnFilter>;
  outlierFilters?: Record<string, OutlierFilter>;
  predefinedFilters?: Record<string, PredefinedFilterValue>;
  invertFilter?: boolean;
}

/**
 * Apply a saved filter preset.
 *
 * @param dataId the identifier of the data instance
 * @param name the name of the preset to apply
 * @return response with applied filter settings
 */
export async function applyFilterPreset(
  dataId: string,
  name: string,
): Promise<ApplyFilterPresetResponse | undefined> {
  return await GenericRepository.getDataFromService<ApplyFilterPresetResponse>(
    buildURLString(`/dtale/apply-filter-preset/${dataId}`, { name }),
  );
}

/** Response for deleting a filter preset */
export interface DeleteFilterPresetResponse extends GenericRepository.BaseResponse {
  filterPresets: Record<string, FilterPreset>;
}

/**
 * Delete a saved filter preset.
 *
 * @param dataId the identifier of the data instance
 * @param name the name of the preset to delete
 * @return response with updated filter presets
 */
export async function deleteFilterPreset(
  dataId: string,
  name: string,
): Promise<DeleteFilterPresetResponse | undefined> {
  return await GenericRepository.getDataFromService<DeleteFilterPresetResponse>(
    buildURLString(`/dtale/delete-filter-preset/${dataId}`, { name }),
  );
}
