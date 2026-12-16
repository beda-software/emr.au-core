import { t, Trans } from '@lingui/macro';
import { Button, Tooltip, Input } from 'antd';
import { useCallback, useMemo } from 'react';
import { SingleValue } from 'react-select';

import { Select } from '@beda.software/emr/components';

import logo from 'src/images/logo.svg';
import { auCloudBuild } from 'src/services/cloud';
import { authProvidersConfig, AuthProvider, type SharedCredentials } from 'src/services/auth';

import { SignInProps, useSignIn } from './hooks';
import s from './SignIn.module.scss';
import { S } from './SignIn.styles';

interface SharedCredentialsProps {
    sharedCredentials: SharedCredentials;
}

function SharedCredentials(props: SharedCredentialsProps) {
    const { sharedCredentials } = props;

    return (
        <S.CredentialsWrapper>
            <S.CredentialsBlock>
                <S.CredentialsList>
                    {sharedCredentials.accountDetails.map((accountDetails) => {
                        return (
                            <S.CredentialsBlock key={accountDetails.login}>
                                <S.CredentialsBlock>
                                    <S.CredentialLabel>{t`Username`}</S.CredentialLabel>
                                    <Tooltip title={t`${accountDetails.accountDescription}`}>
                                        <S.CredentialName>{accountDetails.login}</S.CredentialName>
                                    </Tooltip>
                                </S.CredentialsBlock>
                                {accountDetails.password ? (
                                    <S.CredentialsBlock>
                                        <S.CredentialLabel>{t`Password`}</S.CredentialLabel>
                                        <span>{accountDetails.password}</span>
                                    </S.CredentialsBlock>
                                ) : null}
                            </S.CredentialsBlock>
                        );
                    })}
                </S.CredentialsList>
            </S.CredentialsBlock>
            {sharedCredentials.commonPassword ? (
                <S.CredentialsBlock>
                    <S.CredentialLabel>{t`Password`}</S.CredentialLabel>
                    <S.CredentialsList>
                        <span>password</span>
                    </S.CredentialsList>
                </S.CredentialsBlock>
            ) : null}
        </S.CredentialsWrapper>
    );
}

interface ProvidersSelectProps {
    defaultProvider: AuthProvider;
    onChange: (authProvider: AuthProvider) => void;
}

interface ProviderSelectItem {
    value: AuthProvider;
    label: string;
}

function ProvidersSelect(props: ProvidersSelectProps) {
    const options: ProviderSelectItem[] = Object.entries(authProvidersConfig).map(([authProvider, configItem]) => ({
        value: authProvider as AuthProvider,
        label: configItem.client.tabTitle,
    }));

    const defaultValue = useMemo(
        () => options.find((item) => item.value === props.defaultProvider),
        [options, props.defaultProvider],
    );

    const onChange = useCallback(
        (selectedItem: SingleValue<ProviderSelectItem>) => {
            if (selectedItem) {
                props.onChange(selectedItem.value);
            }
        },
        [props],
    );

    return (
        <Select<ProviderSelectItem>
            options={options}
            defaultValue={defaultValue}
            onChange={(selectedItem) => {
                // TODO: IsMulti generic should be defined to resolve selectedItem type correctly
                // https://react-select.com/typescript#select-generics
                onChange(selectedItem as SingleValue<ProviderSelectItem>);
            }}
        />
    );
}

function persistToken(token:string){
    localStorage.setItem('presavedToken', token)
}

export function SignIn(props: SignInProps) {
    const { activeAuthProvider, authorize, setAuthProvider, authClientConfig } = useSignIn(props);
    const showTokenInput = authProvidersConfig[activeAuthProvider].signIn.type === 'presaved-token';

    return (
        <S.Container>
            <S.Form>
                <div className={s.header}>
                    <S.Text>{t`Welcome to`}</S.Text>
                    <img src={logo} alt="" />
                </div>
                {!auCloudBuild && <ProvidersSelect defaultProvider={activeAuthProvider} onChange={setAuthProvider} />}
                <S.Message>
                    <b>
                        <Trans>{authClientConfig.message}</Trans>
                    </b>
                    {authClientConfig.sharedCredentials ? (
                        <SharedCredentials sharedCredentials={authClientConfig.sharedCredentials} />
                    ) : null}
                </S.Message>
                {showTokenInput ? <Input onChange={(e) => persistToken(e.target.value)} /> : undefined}
                <Button type="primary" onClick={authorize} size="large">
                    {t`Log in`}
                </Button>
            </S.Form>
        </S.Container>
    );
}
