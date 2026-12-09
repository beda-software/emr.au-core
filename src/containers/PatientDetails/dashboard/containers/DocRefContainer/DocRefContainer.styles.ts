import { Typography } from 'antd';
import styled from 'styled-components';

export const S = {
    Container: styled.div`
        display: flex;
        flex-direction: column;
        gap: 10px;
        flex: 1;
    `,
    PatientSummaryItemContainer: styled.div`
        display: flex;
        flex-direction: column;
    `,
    PatientSummaryItemText: styled(Typography.Text)`
        white-space: pre-line;
    `,
    Narrative: styled.div`
        table {
            border-collapse: collapse;
            margin: 4px 0;
        }
        th,
        td {
            border: 1px solid ${({ theme }) => theme.neutralPalette.gray_4};
            padding: 2px 8px;
            text-align: left;
        }
        h5 {
            display: none;
        }
    `,
    ResourceFetchInfoContainer: styled.div`
        display: flex;
        flex-direction: column;
        gap: 10px;
    `,
};
