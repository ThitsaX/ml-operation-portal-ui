// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import React, { useRef, useEffect, useState } from 'react';
import Select, { SingleValue, MultiValue, MenuPlacement } from 'react-select';
import { type InputActionMeta } from 'react-select';
import { useTranslation } from 'react-i18next';

export type OptionType = {
  value: string;
  label: string;
};

interface BaseProps {
  options: OptionType[];
  inputId?: string;
  placeholder?: string;
  maxMenuHeight?: number;
  width?: string | number;
  includeAllOption?: boolean;
  isClearable?: boolean;
  isSearchable?: boolean;
  isDisabled?: boolean;
  isLoading?: boolean;
  isOptionDisabled?: (option: OptionType) => boolean;
  noOptionsMessage?: () => string;
  inputValue?: string;
  onInputChange?: (inputValue: string, actionMeta: InputActionMeta) => string;
  menuPlacement?: MenuPlacement; // 'auto' | 'top' | 'bottom'
  menuPortalTarget?: boolean | HTMLElement;
  size?: 'sm' | 'md' | 'lg'; // Add size prop without default
  scrollWheel?: boolean;
}

interface SingleSelectProps extends BaseProps {
  isMulti?: false;
  value: OptionType | null;
  onChange: (selected: OptionType | null) => void;
}

interface MultiSelectProps extends BaseProps {
  isMulti: true;
  value: OptionType[];
  onChange: (selected: OptionType[]) => void;
}

type UnifiedSelectProps = SingleSelectProps | MultiSelectProps;

const CustomSelect: React.FC<UnifiedSelectProps> = (props) => {
  const { t } = useTranslation();

  const {
    options,
    inputId,
    value,
    placeholder,
    maxMenuHeight = 200,
    isMulti = false,
    width = '100%',
    includeAllOption = false,
    isClearable = false,
    isSearchable = true,
    isDisabled = false,
    isLoading = false,
    isOptionDisabled,
    noOptionsMessage,
    inputValue,
    onInputChange,
    menuPlacement = 'auto',
    menuPortalTarget = false,
    size, // No default value
    scrollWheel = false // default false
  } = props;

  const finalOptions = includeAllOption
    ? [{ value: 'ALL', label: t('ui.all') }, ...options]
    : options;

  const handleChange = (
    selected: SingleValue<OptionType> | MultiValue<OptionType>
  ) => {
    if (props.isMulti) {
      props.onChange(selected as OptionType[]);
    } else {
      props.onChange(selected as OptionType | null);
    }
  };

  // Size-based styles - only applied when size is specified
  const getSizeStyles = (): Record<string, any> => {
    if (!size) return {};
    const sizeStyles: Record<string, any> = {
      sm: {
        control: { minHeight: '22px', fontSize: '12px' },
        valueContainer: { height: '22px', padding: '0 6px' },
        placeholder: { fontSize: '12px' },
        dropdownIndicator: { padding: '4px' },
        option: { fontSize: '12px', padding: '4px 8px', minHeight: '24px' },
        menuList: { fontSize: '12px' }
      },
      md: {
        control: { minHeight: '38px', fontSize: '14px' },
        valueContainer: { height: '36px', padding: '0 12px' },
        placeholder: { fontSize: '14px' },
        dropdownIndicator: { padding: '8px' },
        option: { fontSize: '14px', padding: '8px 12px', minHeight: '36px' },
        menuList: { fontSize: '14px' }
      },
      lg: {
        control: { minHeight: '48px', fontSize: '16px' },
        valueContainer: { height: '46px', padding: '0 12px' },
        placeholder: { fontSize: '16px' },
        dropdownIndicator: { padding: '10px' },
        option: { fontSize: '16px', padding: '10px 12px', minHeight: '44px' },
        menuList: { fontSize: '16px' }
      }
    };
    return sizeStyles[size] || {};
  };

  const sizeStyles = getSizeStyles();

  const WheelMenuList = (menuProps: any) => {
    const ref = useRef<HTMLDivElement>(null);
    const [currentIndex, setCurrentIndex] = useState(() => {
      const val = value as OptionType | null;
      const initialIndex = finalOptions.findIndex(
        (opt) => opt.value === val?.value
      );
      return initialIndex >= 0 ? initialIndex : 0;
    });

    const itemHeight = 25;

    useEffect(() => {
      if (ref.current) {
        const centerOffset = (maxMenuHeight - itemHeight) / 2;
        ref.current.scrollTop = currentIndex * itemHeight - centerOffset;
      }
    }, [currentIndex]);

    const handleScroll = (direction: 'up' | 'down') => {
      const newIndex =
        direction === 'down'
          ? Math.min(currentIndex + 1, finalOptions.length - 1)
          : Math.max(currentIndex - 1, 0);

      setCurrentIndex(newIndex);
      handleChange(finalOptions[newIndex]);
    };

    const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
      e.preventDefault();
      if (e.deltaY > 0 || e.deltaX > 0) {
        handleScroll('down');
      } else if (e.deltaY < 0 || e.deltaX < 0) {
        handleScroll('up');
      }
    };

    return (
      <div
        ref={ref}
        onWheel={handleWheel}
        tabIndex={0}
        style={{
          maxHeight: maxMenuHeight,
          height: maxMenuHeight,
          overflowY: 'auto',
          position: 'relative',
          textAlign: 'center',
          userSelect: 'none'
        }}>
        <div>
          {finalOptions.map((opt, i) => (
            <div
              key={opt.value}
              style={{
                height: `${itemHeight}px`,
                display: 'flex',
                justifyContent: 'center',
                color: i === currentIndex ? 'white' : '#333',
                backgroundColor: i === currentIndex ? '#0096FF' : 'transparent',
                fontSize: '12px'
              }}
              onClick={() => {
                setCurrentIndex(i);
                handleChange(opt);
              }}>
              {opt.label}
            </div>
          ))}
        </div>
      </div>
    );
  };

  const isScopedMenu = typeof menuPortalTarget === 'object';
  const selectProps = {
    isMulti,
    inputId,
    options: finalOptions,
    value,
    onChange: handleChange,
    placeholder: placeholder || t('ui.select'),
    isClearable,
    isSearchable,
    onKeyDown: (event: React.KeyboardEvent) => {
      if (!isSearchable && (event.key.length === 1 || event.key === 'Backspace')) {
        event.preventDefault();
      }
    },
    isDisabled,
    isLoading,
    isOptionDisabled,
    noOptionsMessage,
    inputValue,
    onInputChange,
    menuPlacement,
    menuPortalTarget: isScopedMenu
      ? menuPortalTarget
      : menuPortalTarget
        ? document.body
        : undefined,
    menuPosition: isScopedMenu ? ('fixed' as const) : ('absolute' as const),
    closeMenuOnScroll: false,
    menuShouldBlockScroll: !isScopedMenu,
    components: scrollWheel ? { MenuList: WheelMenuList } : undefined,
    styles: {
      menuPortal: (base: any) => ({ ...base, zIndex: 9999 }),
      menuList: (base: any) => ({
        ...base,
        maxHeight: maxMenuHeight,
        overflowY: 'auto',
        ...sizeStyles.menuList
      }),
      placeholder: (base: any) => ({
        ...base,
        fontWeight: 400,
        pointerEvents: 'none',
        lineHeight: '1',
        ...sizeStyles.placeholder
      }),
      valueContainer: (base: any) => ({
        ...base,
        ...sizeStyles.valueContainer
      }),
      container: (base: any) => ({
        ...base,
        overflow: 'visible',
        width
      }),
      control: (base: any) => ({
        ...base,
        ...sizeStyles.control
      }),
      dropdownIndicator: (base: any) => ({
        ...base,
        ...sizeStyles.dropdownIndicator
      }),
      option: (base: any, state: any) => ({
        ...base,
        ...sizeStyles.option,
        color: state.isDisabled ? '#4A5568' : base.color,
        opacity: state.isDisabled ? 1 : base.opacity,
        cursor: state.isDisabled ? 'not-allowed' : 'default'
      })
    }
  };

  return <Select {...selectProps} />;
};

export default CustomSelect;
