import { createSelector, PayloadAction } from '@reduxjs/toolkit';
import * as React from 'react';
import { WithTranslation, withTranslation } from 'react-i18next';

import ButtonToggle from '../../ButtonToggle';
import { ColumnFilter, OutlierFilter } from '../../dtale/DataViewerState';
import * as serverState from '../../dtale/serverStateManagement';
import { getLocation, getOpenerLocation } from '../../location';
import { closeChart } from '../../redux/actions/charts';
import * as dtaleActions from '../../redux/actions/dtale';
import * as settingsActions from '../../redux/actions/settings';
import { useAppDispatch, useAppSelector } from '../../redux/hooks';
import { selectDataId, selectEnableCustomFilters, selectQueryEngine, selectSettings } from '../../redux/selectors';
import { FilterPreset, InstanceSettings, PredefinedFilterValue, QueryEngine } from '../../redux/state/AppState';
import { RemovableError } from '../../RemovableError';
import * as CustomFilterRepository from '../../repository/CustomFilterRepository';
import { Checkbox } from '../create/LabeledCheckbox';

import ContextVariables from './ContextVariables';
import PandasQueryHelp from './PandasQueryHelp';
import QueryExamples from './QueryExamples';
import StructuredFilters from './StructuredFilters';

export const DISABLED_CUSTOM_FILTERS_MSG = [
  'Custom Filtering is currently disabled.  This feature is only for trusted environments, in order to unlock this ',
  'feature you must do one of the following:\n\n',
  '- add "enable_custom_filters=True" to your dtale.show call\n',
  '- run this code before calling dtale.show\n',
  '\timport dtale.global_state as global_state\n\tglobal_state.set_app_settings(dict(enable_custom_filters=True))\n',
  '- add "enable_custom_filters = True" to the [app] section of your dtale.ini config file',
].join('');

export const selectResult = createSelector(
  [selectDataId, selectQueryEngine, selectEnableCustomFilters, selectSettings],
  (dataId, queryEngine, enableCustomFilters, settings) => ({ dataId, queryEngine, enableCustomFilters, settings }),
);

const FilterPopup: React.FC<WithTranslation> = ({ t }) => {
  const { dataId, queryEngine, enableCustomFilters, settings } = useAppSelector(selectResult);
  const dispatch = useAppDispatch();
  const onClose = (): PayloadAction<void> => dispatch(closeChart());
  const updateSettings = (updatedSettings: Partial<InstanceSettings>, callback?: () => void): void =>
    dispatch(settingsActions.updateSettings(updatedSettings, callback));
  const setEngine = (engine: QueryEngine): PayloadAction<QueryEngine> => dispatch(dtaleActions.setQueryEngine(engine));

  const [query, setQuery] = React.useState('');
  const [highlightFilter, setHighlightFilter] = React.useState(settings.highlightFilter ?? false);
  const [contextVars, setContextVars] = React.useState<Array<{ name: string; value: string }>>([]);
  const [columnFilters, setColumnFilters] = React.useState<Record<string, ColumnFilter>>({});
  const [outlierFilters, setOutlierFilters] = React.useState<Record<string, OutlierFilter>>({});
  const [error, setError] = React.useState<React.JSX.Element>();
  const [filterPresets, setFilterPresets] = React.useState<Record<string, FilterPreset>>({});
  const [selectedPreset, setSelectedPreset] = React.useState<string>('');
  const [newPresetName, setNewPresetName] = React.useState<string>('');
  const [showSaveDialog, setShowSaveDialog] = React.useState(false);

  React.useEffect(() => {
    CustomFilterRepository.loadInfo(dataId).then((response) => {
      if (response?.error) {
        setError(<RemovableError {...response} onRemove={() => setError(undefined)} />);
        return;
      }
      if (response) {
        setQuery(response.query);
        setHighlightFilter(response.highlightFilter);
        setContextVars(response.contextVars);
        setColumnFilters(response.columnFilters);
        setOutlierFilters(response.outlierFilters);
        setFilterPresets(response.filterPresets ?? {});
      }
    });
  }, []);

  const save = async (): Promise<void> => {
    const response = await CustomFilterRepository.save(dataId, query);
    if (response?.error) {
      setError(<RemovableError {...response} onRemove={() => setError(undefined)} />);
      return;
    }
    if (getLocation().pathname.startsWith('/dtale/popup/filter')) {
      getOpenerLocation().reload();
      window.close();
    } else {
      updateSettings({ query }, onClose);
    }
  };

  const saveHighlightFilter = async (updatedHighlightFilter: boolean): Promise<void> => {
    await serverState.updateSettings({ highlightFilter: updatedHighlightFilter }, dataId);
    if (getLocation().pathname.startsWith('/dtale/popup/filter')) {
      getOpenerLocation().reload();
    } else {
      updateSettings({ highlightFilter: updatedHighlightFilter }, () => setHighlightFilter(updatedHighlightFilter));
    }
  };

  const dropFilter = async <T,>(
    prop: string,
    filters: Record<string, T>,
    setter: (value: Record<string, T>) => void,
    col: string,
  ): Promise<void> => {
    const updatedFilters = Object.keys(filters).reduce(
      (res, key) => (key !== col ? { ...res, [key]: filters[key] } : res),
      {},
    );
    const updatedSettings = { [prop]: updatedFilters };
    await serverState.updateSettings(updatedSettings, dataId);
    if (getLocation().pathname.startsWith('/dtale/popup/filter')) {
      getOpenerLocation().reload();
    } else {
      updateSettings(updatedSettings, () => setter(updatedFilters));
    }
  };

  const clear = async (): Promise<void> => {
    await serverState.updateSettings({ query: '' }, dataId);
    if (getLocation().pathname.startsWith('/dtale/popup/filter')) {
      getOpenerLocation().reload();
      window.close();
    } else {
      updateSettings({ query: '' }, onClose);
    }
  };

  const updateEngine = async (engine: QueryEngine): Promise<void> => {
    await serverState.updateQueryEngine(engine);
    setEngine(engine);
  };

  const savePreset = async (): Promise<void> => {
    if (!newPresetName.trim()) {
      return;
    }
    const response = await CustomFilterRepository.saveFilterPreset(dataId, newPresetName.trim());
    if (response?.error) {
      setError(<RemovableError {...response} onRemove={() => setError(undefined)} />);
      return;
    }
    if (response) {
      setFilterPresets(response.filterPresets);
      setShowSaveDialog(false);
      setNewPresetName('');
    }
  };

  const applyPreset = async (): Promise<void> => {
    if (!selectedPreset) {
      return;
    }
    const response = await CustomFilterRepository.applyFilterPreset(dataId, selectedPreset);
    if (response?.error) {
      setError(<RemovableError {...response} onRemove={() => setError(undefined)} />);
      return;
    }
    if (response) {
      if (response.query !== undefined) {
        setQuery(response.query);
      }
      if (response.highlightFilter !== undefined) {
        setHighlightFilter(response.highlightFilter);
        await serverState.updateSettings({ highlightFilter: response.highlightFilter }, dataId);
      }
      if (response.columnFilters !== undefined) {
        setColumnFilters(response.columnFilters);
        await serverState.updateSettings({ columnFilters: response.columnFilters }, dataId);
      }
      if (response.outlierFilters !== undefined) {
        setOutlierFilters(response.outlierFilters);
        await serverState.updateSettings({ outlierFilters: response.outlierFilters }, dataId);
      }
      if (response.predefinedFilters !== undefined) {
        await serverState.updateSettings({ predefinedFilters: response.predefinedFilters }, dataId);
      }
      if (response.invertFilter !== undefined) {
        await serverState.updateSettings({ invertFilter: response.invertFilter }, dataId);
      }
      const updatedSettings: Partial<InstanceSettings> = {};
      if (response.query !== undefined) {
        updatedSettings.query = response.query;
      }
      if (response.highlightFilter !== undefined) {
        updatedSettings.highlightFilter = response.highlightFilter;
      }
      if (getLocation().pathname.startsWith('/dtale/popup/filter')) {
        getOpenerLocation().reload();
      } else {
        updateSettings(updatedSettings);
      }
    }
  };

  const deletePreset = async (): Promise<void> => {
    if (!selectedPreset) {
      return;
    }
    const response = await CustomFilterRepository.deleteFilterPreset(dataId, selectedPreset);
    if (response?.error) {
      setError(<RemovableError {...response} onRemove={() => setError(undefined)} />);
      return;
    }
    if (response) {
      setFilterPresets(response.filterPresets);
      setSelectedPreset('');
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent<HTMLInputElement>): void => {
    if (e.key === 'Enter') {
      savePreset();
    }
  };

  return (
    <React.Fragment>
      <div className="modal-body filter-modal">
        {error}
        <div className="row pt-3 pb-3">
          <span className="font-weight-bold col-auto pr-3">{t('Highlight Filtered Rows', { ns: 'main' })}</span>
          <Checkbox value={highlightFilter} setter={saveHighlightFilter} className="pt-1" />
        </div>
        <div className="row">
          <div className="col-md-7">
            <div className="row h-100">
              <div className="col-md-12 h-100">
                <StructuredFilters
                  label={t('Column Filters', { ns: 'filter' })}
                  filters={columnFilters}
                  dropFilter={(col: string) => dropFilter('columnFilters', columnFilters, setColumnFilters, col)}
                />
                <StructuredFilters
                  label={t('Outlier Filters', { ns: 'filter' })}
                  filters={outlierFilters}
                  dropFilter={(col: string) => dropFilter('outlierFilters', outlierFilters, setOutlierFilters, col)}
                />
                <div className="font-weight-bold pt-3 pb-3">{t('Custom Filter', { ns: 'filter' })}</div>
                <textarea
                  style={{ width: '100%', height: 150 }}
                  value={enableCustomFilters ? query : DISABLED_CUSTOM_FILTERS_MSG}
                  onChange={(event) => setQuery(event.target.value)}
                  disabled={!enableCustomFilters}
                />
              </div>
            </div>
          </div>
          <div className="col-md-5">
            <QueryExamples />
          </div>
        </div>
        <div className="row pb-0">
          <span className="font-weight-bold col-auto pr-0">{t('Query Engine', { ns: 'filter' })}</span>
          <ButtonToggle
            className="ml-auto mr-3 font-weight-bold col"
            options={Object.values(QueryEngine).map((value) => ({ value }))}
            update={updateEngine}
            defaultValue={queryEngine}
          />
        </div>
        <div className="row pt-3 pb-3">
          <span className="font-weight-bold col-auto pr-3">{t('Filter Presets', { ns: 'filter' })}</span>
          <div className="col d-flex align-items-center">
            <select
              className="form-control col-auto mr-2"
              value={selectedPreset}
              onChange={(e) => setSelectedPreset(e.target.value)}
            >
              <option value="">{t('Select a preset', { ns: 'filter' })}</option>
              {Object.keys(filterPresets).map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
            <button
              className="btn btn-sm btn-secondary mr-2"
              onClick={applyPreset}
              disabled={!selectedPreset}
            >
              <span>{t('Apply Preset', { ns: 'filter' })}</span>
            </button>
            <button
              className="btn btn-sm btn-danger mr-2"
              onClick={deletePreset}
              disabled={!selectedPreset}
            >
              <span>{t('Delete Preset', { ns: 'filter' })}</span>
            </button>
            <button className="btn btn-sm btn-primary" onClick={() => setShowSaveDialog(true)}>
              <span>{t('Save Preset', { ns: 'filter' })}</span>
            </button>
          </div>
        </div>
        {showSaveDialog && (
          <div className="row pt-2 pb-3 bg-light rounded p-3">
            <div className="col-auto font-weight-bold pt-2">{t('Preset Name', { ns: 'filter' })}</div>
            <div className="col">
              <input
                type="text"
                className="form-control"
                value={newPresetName}
                onChange={(e) => setNewPresetName(e.target.value)}
                onKeyPress={handleKeyPress}
                placeholder={t('Enter preset name', { ns: 'filter' })}
                autoFocus
              />
            </div>
            <div className="col-auto">
              <button className="btn btn-primary mr-2" onClick={savePreset}>
                <span>{t('Save', { ns: 'filter' })}</span>
              </button>
              <button className="btn btn-secondary" onClick={() => setShowSaveDialog(false)}>
                <span>{t('Cancel', { ns: 'filter' })}</span>
              </button>
            </div>
          </div>
        )}
        <div className="row">
          <div className="col-md-12">{contextVars.length > 0 && <ContextVariables contextVars={contextVars} />}</div>
        </div>
      </div>
      <div className="modal-footer">
        <PandasQueryHelp />
        {enableCustomFilters && (
          <>
            <button className="btn btn-primary" onClick={clear}>
              <span>{t('Clear', { ns: 'filter' })}</span>
            </button>
            <button className="btn btn-primary" onClick={save}>
              <span>{t('Apply', { ns: 'filter' })}</span>
            </button>
          </>
        )}
      </div>
    </React.Fragment>
  );
};

export default withTranslation(['filter', 'main'])(FilterPopup);
